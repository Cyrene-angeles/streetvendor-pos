'use client';
import { useState, useEffect } from 'react';
import { fetchBalances, type Balances } from '@/lib/balances';

export default function BalanceCard({ publicKey }: { publicKey: string }) {
  const [balances, setBalances] = useState<Balances | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchBalances(publicKey)
      .then(setBalances)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [publicKey]);

  if (loading) return <p className="text-gray-400">Loading balances...</p>;
  if (!balances) return <p className="text-red-400">Failed to load balances</p>;

  return (
    <div className="grid grid-cols-2 gap-4 mt-4">
      <div className="bg-gray-50 border rounded p-4">
        <p className="text-xs text-gray-500 uppercase">XLM</p>
        <p className="text-2xl font-bold">{balances.xlm}</p>
      </div>
      <div className="bg-gray-50 border rounded p-4">
        <p className="text-xs text-gray-500 uppercase">USDC</p>
        <p className="text-2xl font-bold">{balances.usdc}</p>
      </div>
    </div>
  );
}