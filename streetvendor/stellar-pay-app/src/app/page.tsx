'use client';
import { useEffect, useState } from 'react';
import { Horizon } from '@stellar/stellar-sdk';
import { QRCodeCanvas } from 'qrcode.react';
import ConnectWallet from '@/components/ConnectWallet';
import { useWallet } from '@/hooks/useWallet';

const horizonServer = new Horizon.Server('https://horizon-testnet.stellar.org');

type HorizonOperationRecord = {
  type: string;
  to?: string;
  id: string;
  amount: string;
  asset_type: string;
  asset_code?: string;
  from: string;
  created_at: string;
};

type HorizonPaymentOperationRecord = HorizonOperationRecord & {
  type: 'payment';
  to: string;
};

type RecentPayment = {
  id: string;
  amount: string;
  assetCode: string;
  from: string;
  createdAt: string;
};

function isPaymentRecord(record: HorizonOperationRecord): record is HorizonPaymentOperationRecord {
  return record.type === 'payment' && typeof record.to === 'string';
}

function isToday(dateString: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return new Date(dateString) >= today;
}

function AppContent() {
  const { publicKey, connecting, error, connect, disconnect } = useWallet();
  const [payments, setPayments] = useState<RecentPayment[]>([]);
  const [history, setHistory] = useState<
    { hash: string; amount: string; dest: string; from: string; createdAt: string; assetCode: string }[]
  >([]);
  const [totalToday, setTotalToday] = useState('0.00');
  const [streamError, setStreamError] = useState<string | null>(null);
  const [loadingPayments, setLoadingPayments] = useState(false);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const isLoading = connecting || loadingPayments || loading;

  const shortAddress = (addr: string | undefined) => {
    if (!addr) return '';
    return addr.length > 12 ? `${addr.slice(0, 6)}...${addr.slice(-6)}` : addr;
  };

  const handleCopy = async () => {
    if (!publicKey) return;
    try {
      await navigator.clipboard.writeText(publicKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      // ignore copy errors
    }
  };

  useEffect(() => {
    if (!publicKey) {
      setPayments([]);
      setTotalToday('0.00');
      setStreamError(null);
      return;
    }

    let stopStream: (() => void) | null = null;

    const verifyAccount = async () => {
      setLoading(true);
      setStreamError(null);
      try {
        // verify account exists on the network
        await (horizonServer as any).loadAccount(publicKey);
      } catch (err: any) {
        setStreamError(err?.message || String(err));
      } finally {
        setLoading(false);
      }
    };

    const loadPayments = async () => {
      setLoadingPayments(true);
      setStreamError(null);

      try {
        const response = await horizonServer
          .payments()
          .forAccount(publicKey)
          .order('desc')
          .limit(20)
          .call();

        const records = response.records as HorizonOperationRecord[];
        const inboundPayments = records
          .filter((record): record is HorizonPaymentOperationRecord => record.type === 'payment' && record.to === publicKey)
          .map(record => ({
            id: record.id,
            amount: record.amount,
            assetCode: record.asset_type === 'native' ? 'XLM' : record.asset_code || record.asset_type,
            from: record.from,
            createdAt: record.created_at,
          }));

        setPayments(inboundPayments.slice(0, 10));
        setTotalToday(
          inboundPayments
            .filter(payment => isToday(payment.createdAt) && payment.assetCode === 'XLM')
            .reduce((sum: number, payment: RecentPayment) => sum + parseFloat(payment.amount), 0)
            .toFixed(7)
        );
      } catch (e: any) {
        setStreamError(e?.message || String(e));
      } finally {
        setLoadingPayments(false);
      }
    };

    // verify network/account then load payments
    verifyAccount().then(() => loadPayments());

    stopStream = horizonServer
      .payments()
      .forAccount(publicKey)
      .cursor('now')
      .stream({
        onmessage: (record: any) => {
          if (record.type !== 'payment' || record.to !== publicKey) return;

          const paymentRecord = record as HorizonPaymentOperationRecord;

          const newPayment: RecentPayment = {
            id: paymentRecord.id,
            amount: paymentRecord.amount,
            assetCode: paymentRecord.asset_type === 'native' ? 'XLM' : paymentRecord.asset_code || paymentRecord.asset_type,
            from: paymentRecord.from,
            createdAt: paymentRecord.created_at,

          };

          setPayments(prev => [newPayment, ...prev].slice(0, 10));

          // Append to history with full metadata (include tx hash when available)
          const txHash = (paymentRecord as any).transaction_hash || (paymentRecord as any).transactionHash || '';
          setHistory(prev => [
            {
              hash: txHash,
              amount: paymentRecord.amount,
              dest: paymentRecord.to,
              from: paymentRecord.from,
              createdAt: paymentRecord.created_at,
              assetCode: newPayment.assetCode,
            },
            ...prev,
          ].slice(0, 50));

          if (paymentRecord.asset_type === 'native' && isToday(paymentRecord.created_at)) {
            setTotalToday(prev => (parseFloat(prev) + parseFloat(paymentRecord.amount)).toFixed(7));
          }
        },
        onerror: (err: any) => {
          setStreamError(err?.message || String(err));
        },
      });

    return () => {
      stopStream?.();
    };
  }, [publicKey]);
  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50">
        <div className="mx-auto max-w-6xl px-4 py-12">
          <div className="h-8 w-1/3 rounded bg-slate-200 animate-pulse mb-6" role="status" aria-live="polite">
            <span className="sr-only">Loading</span>
          </div>
          <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
            <div className="h-64 rounded-[32px] bg-slate-200 animate-pulse" />
            <div className="h-64 rounded-[32px] bg-slate-200 animate-pulse" />
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">Street Vendor POS</h1>
            <p className="mt-2 text-sm text-slate-500">
              Connect your Freighter wallet to start accepting customer payments in real time.
            </p>
          </div>
          <ConnectWallet
            publicKey={publicKey}
            connecting={connecting}
            error={error}
            connect={connect}
            disconnect={disconnect}
          />
        </div>

        {!publicKey && !connecting ? (
          <div className="mt-16 rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-600 shadow-sm">
            <p className="text-lg font-medium">Connect your Freighter wallet to get started.</p>
            <p className="mt-3 text-sm text-slate-500">
              Customers can scan the QR code once your wallet is connected.
            </p>
          </div>
        ) : null}

        {publicKey ? (
          <section className="mt-10 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
            <div className="rounded-[32px] bg-white p-8 shadow-sm ring-1 ring-slate-200">
              <div className="flex flex-col gap-2">
                <p className="text-sm uppercase tracking-[0.32em] text-slate-500">Total Collected Today</p>
                <h2 className="text-5xl font-semibold text-slate-900">
                  {loadingPayments ? 'Loading…' : `${totalToday} XLM`}
                </h2>
                <p className="text-sm text-slate-500">Live payments appear instantly as customers pay.</p>
              </div>

              <div className="mt-10 flex flex-col space-y-6">
                <div className="rounded-3xl bg-slate-50 p-5">
                  <p className="text-xs uppercase tracking-[0.24em] text-slate-500">Connected Vendor Address</p>
                  {isLoading ? (
                    <div className="mt-4 space-y-2">
                      <div className="h-4 w-40 rounded bg-slate-200 animate-pulse" />
                      <div className="h-8 w-full rounded bg-slate-200 animate-pulse" />
                    </div>
                  ) : (
                    <div className="mt-4 flex flex-col items-start gap-3 min-w-0">
                      <p className="break-words font-mono text-sm text-slate-900 truncate w-full" title={publicKey}>{publicKey}</p>
                      <button
                        onClick={handleCopy}
                        className="mt-2 inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-800"
                      >
                        📋 Copy Address
                      </button>
                    </div>
                  )}
                </div>
                <div className="rounded-3xl bg-slate-50 p-5">
                  <p className="text-xs uppercase tracking-[0.24em] text-slate-500">Scan to Pay</p>
                  <div className="mt-4 flex justify-center">
                    <div className="inline-block rounded-3xl bg-white p-4 shadow-sm">
                      <QRCodeCanvas value={publicKey} size={180} bgColor="#ffffff" fgColor="#0f172a" />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-[32px] bg-white p-8 shadow-sm ring-1 ring-slate-200">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm uppercase tracking-[0.32em] text-slate-500">Recent Inbound Payments</p>
                  <p className="mt-1 text-xs text-slate-400">Updates automatically via Stellar stream.</p>
                </div>
              </div>

              {streamError ? (
                <div className="mt-6 rounded-3xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
                  Stream error: {streamError}
                </div>
              ) : null}

              <div className="mt-6 space-y-4">
                {isLoading ? (
                  <div className="space-y-3">
                    <div className="h-16 rounded-3xl bg-slate-200 animate-pulse" />
                    <div className="h-12 rounded-3xl bg-slate-200 animate-pulse" />
                    <div className="h-12 rounded-3xl bg-slate-200 animate-pulse" />
                  </div>
                ) : (history.length === 0 && payments.length === 0) ? (
                  <div className="rounded-3xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-500">
                    No inbound payments yet.
                  </div>
                ) : (
                  (history.length > 0 ? history : payments).map(item => (
                    <div key={(item as any).hash || (item as any).id} className="rounded-3xl border border-slate-200 p-5">
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 min-w-0">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900">{(item as any).assetCode || 'XLM'}</p>
                            </div>
                            <p className="text-lg font-semibold text-slate-900 flex-shrink-0">{(item as any).amount}</p>
                          </div>
                      <p className="mt-4 text-xs text-slate-400">
                        {new Date((item as any).createdAt).toLocaleString()}
                      </p>
                      <div className="mt-2 flex items-center gap-3 min-w-0">
                        <span className="text-xs text-slate-500">From</span>
                        <span className="text-xs font-mono text-slate-700 truncate" title={(item as any).from}>
                          {shortAddress((item as any).from)}
                        </span>
                        {(item as any).hash ? (
                          <a
                            href={`https://stellar.expert/explorer/testnet/tx/${(item as any).hash}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ml-auto text-xs text-blue-600 hover:underline"
                          >
                            View receipt
                          </a>
                        ) : null}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}

export default function Home() {
  return <AppContent />;
}