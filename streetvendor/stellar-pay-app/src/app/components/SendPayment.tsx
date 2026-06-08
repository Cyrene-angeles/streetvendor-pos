'use client';
import { useState } from 'react';
import { buildPaymentTransaction, submitSignedTransaction, pollTransaction } from '@/lib/payment';

type Status = 'idle' | 'building' | 'signing' | 'submitting' | 'polling' | 'success' | 'error';

export default function SendPayment({ publicKey }: { publicKey: string }) {
  const [destination, setDestination] = useState('');
  const [amount, setAmount] = useState('');
  const [asset, setAsset] = useState('XLM');
  const [status, setStatus] = useState<Status>('idle');
  const [txHash, setTxHash] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSend = async () => {
    setStatus('building');
    setErrorMsg('');
    try {
      const xdr = await buildPaymentTransaction(
        publicKey,
        destination,
        amount,
        asset,
        asset === 'USDC' ? process.env.NEXT_PUBLIC_USDC_ISSUER : undefined
      );

      setStatus('signing');
      const { signTransaction } = await import('@stellar/freighter-api');
      const result = await signTransaction(xdr, {
        networkPassphrase: process.env.NEXT_PUBLIC_NETWORK_PASSPHRASE,
      });

      // Freighter v6 returns an object, not a string
      const signedXdr = typeof result === 'string' ? result : (result as { signedTxXdr: string }).signedTxXdr;

      setStatus('submitting');
      const hash = await submitSignedTransaction(signedXdr);
      setTxHash(hash);

      setStatus('polling');
      await pollTransaction(hash);
      setStatus('success');
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : String(e));
      setStatus('error');
    }
  };

  const statusMessages: Record<Status, string> = {
    idle: '',
    building: 'Building transaction...',
    signing: 'Waiting for Freighter signature...',
    submitting: 'Submitting to network...',
    polling: 'Waiting for confirmation...',
    success: 'Payment successful!',
    error: '',
  };

  const isLoading = ['building', 'signing', 'submitting', 'polling'].includes(status);

  return (
    <div className="mt-6 border rounded p-6 bg-white">
      <h2 className="text-lg font-semibold mb-4">Send Payment</h2>

      <div className="space-y-4">
        <div>
          <label className="block text-sm text-gray-600 mb-1">Asset</label>
          <select
            value={asset}
            onChange={e => setAsset(e.target.value)}
            className="border rounded px-3 py-2 w-full"
          >
            <option value="XLM">XLM</option>
            <option value="USDC">USDC</option>
          </select>
        </div>

        <div>
          <label className="block text-sm text-gray-600 mb-1">Destination Address</label>
          <input
            type="text"
            placeholder="G..."
            value={destination}
            onChange={e => setDestination(e.target.value)}
            className="border rounded px-3 py-2 w-full font-mono text-sm"
          />
        </div>

        <div>
          <label className="block text-sm text-gray-600 mb-1">Amount</label>
          <input
            type="number"
            placeholder="0.00"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            className="border rounded px-3 py-2 w-full"
          />
        </div>

        <button
          onClick={handleSend}
          disabled={isLoading || !destination || !amount}
          className="w-full bg-green-600 text-white py-3 rounded hover:bg-green-700 disabled:opacity-50"
        >
          {isLoading ? statusMessages[status] : 'Send'}
        </button>
      </div>

      {status === 'success' && (
        <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded">
          <p className="text-green-700 font-medium">Payment confirmed!</p>
          <a
            href={`https://stellar.expert/explorer/testnet/tx/${txHash}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 text-sm hover:underline break-all"
          >
            View on Stellar Expert →
          </a>
        </div>
      )}

      {status === 'error' && (
        <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded">
          <p className="text-red-700 text-sm">{errorMsg}</p>
        </div>
      )}
    </div>
  );
}