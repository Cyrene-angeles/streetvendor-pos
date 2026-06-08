'use client';
import { useState } from 'react';
import { fundTestnetAccount } from '@/lib/stellar';

export default function FundAccount({ publicKey }: { publicKey: string }) {
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const fund = async () => {
    setLoading(true);
    try {
      await fundTestnetAccount(publicKey);
      setDone(true);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  if (done) return <p className="text-green-600 text-sm">Account funded with 10,000 XLM testnet</p>;

  return (
    <div>
      <button
        onClick={fund}
        disabled={loading}
        className="text-sm bg-yellow-400 px-3 py-1 rounded hover:bg-yellow-500 disabled:opacity-50"
      >
        {loading ? 'Funding...' : 'Fund with Friendbot (testnet)'}
      </button>
      {error && <p className="text-red-500 text-sm mt-1">{error}</p>}
    </div>
  );
}