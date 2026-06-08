import {
  TransactionBuilder,
  Operation,
  Asset,
  BASE_FEE,
} from '@stellar/stellar-sdk';
import { server, NETWORK_PASSPHRASE } from './stellar';

export async function buildPaymentTransaction(
  senderPublicKey: string,
  destinationPublicKey: string,
  amount: string,
  assetCode: string,
  assetIssuer?: string
): Promise<string> {
  const asset = assetCode === 'XLM'
    ? Asset.native()
    : new Asset(assetCode, assetIssuer!);

  // Always load account fresh for current sequence number
  const account = await server.getAccount(senderPublicKey);

  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(
      Operation.payment({
        destination: destinationPublicKey,
        asset,
        amount,
      })
    )
    .setTimeout(30)
    .build();

  return tx.toXDR();
}

export async function submitSignedTransaction(signedXdr: string): Promise<string> {
  const { TransactionBuilder } = await import('@stellar/stellar-sdk');
  const tx = TransactionBuilder.fromXDR(signedXdr, NETWORK_PASSPHRASE);
  const result = await server.sendTransaction(tx);

  if (result.status === 'ERROR') {
    throw new Error(`Transaction error: ${JSON.stringify(result.errorResult)}`);
  }

  return result.hash;
}

export async function pollTransaction(hash: string): Promise<string> {
  for (let i = 0; i < 60; i++) {
    await new Promise(r => setTimeout(r, 1000));
    const result = await server.getTransaction(hash);
    if (result.status !== 'NOT_FOUND') {
      if (result.status === 'SUCCESS') return 'SUCCESS';
      throw new Error(`Transaction failed: ${result.status}`);
    }
  }
  throw new Error('Transaction timed out after 60 seconds');
}