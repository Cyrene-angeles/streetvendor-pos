import { Horizon } from '@stellar/stellar-sdk';

const horizon = new Horizon.Server('https://horizon-testnet.stellar.org');

export interface Balances {
  xlm: string;
  usdc: string;
}

export async function fetchBalances(publicKey: string): Promise<Balances> {
  const account = await horizon.loadAccount(publicKey);
  let xlm = '0';
  let usdc = '0';

  for (const balance of account.balances) {
    if (balance.asset_type === 'native') {
      xlm = parseFloat(balance.balance).toFixed(2);
    }
    if (
      balance.asset_type === 'credit_alphanum4' &&
      balance.asset_code === 'USDC'
    ) {
      usdc = parseFloat(balance.balance).toFixed(2);
    }
  }
  return { xlm, usdc };
}