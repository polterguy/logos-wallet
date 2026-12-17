import { router } from 'expo-router';
import { formatAmount } from '@/core';
import { getEconomy, getEntryByOperation } from '@/shared/db/economies';
import { useNames } from '@/shared/db/hooks';
import { money } from '@/shared/lib/format';
import { useMyWallet } from '@/shared/sync';
import { ActionButton, ListCard, Row, StatusScreen } from '@/shared/ui';

export type SentParams = {
  economy: string;
  op?: string;
  to?: string;
  amount?: string;
  reason?: string;
  said?: string;
  certain?: string;
};

export function SentScreen(p: SentParams) {
  const economy = getEconomy(p.economy);
  const entry = p.op ? getEntryByOperation(p.economy, p.op) : undefined;
  const names = useNames();
  const mine = useMyWallet(p.economy);
  const home = () => router.dismissTo('/wallet');
  if (!economy) return null;

  if (entry) {
    const f = JSON.parse(entry.payload) as { amount: string; recipient: string };
    return (
      <StatusScreen
        ok
        title="Sent"
        amount={{ value: formatAmount(f.amount, economy.precision), symbol: economy.symbol }}
        message={`to ${names.of(f.recipient)} · in the ledger as entry #${entry.sequence}`}
        footer={
          <>
            <ActionButton label="Done" onPress={home} />
            <ActionButton
              label="View receipt"
              variant="secondary"
              onPress={() => router.replace(`/wallet/transfer/${entry.operation}?economy=${economy.id}`)}
            />
          </>
        }
      >
        <ListCard>
          <Row
            icon="shield"
            iconColor="up"
            title="Verified on this phone"
            subtitle="Signature and entry hash checked"
          />
          <Row icon="wallet" title="New balance" subtitle={money(mine.balance, economy)} />
        </ListCard>
      </StatusScreen>
    );
  }
  const certain = p.certain !== 'no';
  const again = /old number/.test(p.reason ?? '');
  return (
    <StatusScreen
      ok={false}
      title={certain ? 'Not sent' : 'Not sure yet'}
      message={`${p.reason ?? 'The server refused this.'}${certain ? ' Nothing left your wallet.' : ''}`}
      footer={
        <>
          {certain ? (
            <ActionButton
              icon={again ? 'refresh' : undefined}
              label={again ? 'Sign again with the next number' : 'Try again'}
              onPress={() =>
                router.replace(
                  `/wallet/review?key=${encodeURIComponent(p.to ?? '')}&economy=${p.economy}&amount=${p.amount}`,
                )
              }
            />
          ) : (
            <ActionButton label="Check History" onPress={() => router.replace('/wallet/history')} />
          )}
          <ActionButton label="Back to Home" variant="secondary" onPress={home} />
        </>
      }
    >
      <ListCard>
        {p.said ? <Row icon="server" title={`${economy.name} said`} subtitle={p.said} mono /> : null}
        <Row
          icon="wallet"
          title="Your balance"
          subtitle={`${money(mine.balance, economy)}${certain ? ', unchanged' : ', last verified'}`}
        />
      </ListCard>
    </StatusScreen>
  );
}
