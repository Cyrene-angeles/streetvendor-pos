import { rpc, Networks, Asset } from '@stellar/stellar-sdk';

export const NETWORK_PASSPHRASE = Networks.TESTNET;
export const RPC_URL = process.env.NEXT_PUBLIC_SOROBAN_RPC!;
export const server = new rpc.Server(RPC_URL);

export const USDC = new Asset(
  'USDC',
  process.env.NEXT_PUBLIC_USDC_ISSUER!
);

export const XLM = Asset.native();

export async function fundTestnetAccount(publicKey: string): Promise<void> {
  const res = await fetch(`https://friendbot.stellar.org?addr=${publicKey}`);
  if (!res.ok) throw new Error('Friendbot funding failed');
}

export async function getAccount(publicKey: string) {
  return server.getAccount(publicKey);
}