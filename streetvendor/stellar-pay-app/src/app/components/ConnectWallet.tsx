'use client';

type ConnectWalletProps = {
  publicKey: string | null;
  connecting: boolean;
  error: string | null;
  connect: () => Promise<void>;
  disconnect: () => void;
};

export default function ConnectWallet({
  publicKey,
  connecting,
  error,
  connect,
  disconnect,
}: ConnectWalletProps) {
  if (publicKey) {
    return (
      <div className="flex items-center gap-3">
        <span className="text-sm font-mono bg-gray-100 px-3 py-1 rounded">
          {typeof publicKey === 'string' ? `${publicKey.slice(0, 6)}...${publicKey.slice(-6)}` : 'Invalid Address'}
        </span>
        <button
          onClick={disconnect}
          className="text-sm text-red-500 hover:underline"
        >
          Disconnect
        </button>
      </div>
    );
  }

  return (
    <div>
      <button
        onClick={connect}
        disabled={connecting}
        className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:opacity-50"
      >
        {connecting ? 'Connecting...' : 'Connect Freighter'}
      </button>
      {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
    </div>
  );
}