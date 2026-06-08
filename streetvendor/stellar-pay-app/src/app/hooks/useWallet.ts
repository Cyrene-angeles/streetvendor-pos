'use client';
import { useState, useCallback } from 'react';

export function useWallet() {
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const connect = useCallback(async () => {
    setConnecting(true);
    setError(null);
    try {
      // Dynamic import prevents SSR issues
      const { isConnected, requestAccess } = await import('@stellar/freighter-api');

      const connectedStatus = await isConnected();
      if (!connectedStatus.isConnected) {
        throw new Error('Freighter extension not found. Please install it from freighter.app');
      }

      // requestAccess() prompts the user and returns the address string in v6
      let address = await requestAccess();

      // If Freighter returns an object (older API or certain versions), extract address
      if (typeof address === 'object' && address !== null && 'address' in address) {
        address = (address as { address: string }).address;
      }

      if (typeof address !== 'string' || !address) {
        throw new Error('Unable to retrieve address from Freighter.');
      }

      setPublicKey(address);
    } catch (e: unknown) {
      console.error('Freighter connection error:', e);
      const message = e instanceof Error ? e.message : String(e);
      setError(message || 'Unknown error while connecting to Freighter.');
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(() => setPublicKey(null), []);

  return { publicKey, connecting, error, connect, disconnect };
}