import * as Clipboard from 'expo-clipboard';
import { dealLink, type DealLink } from '@/shared/lib/deal';
import { shareText } from '@/shared/lib/share';
import { now } from '@/shared/lib/time';
import { useToast } from '@/shared/stores/toast';
import { ActionButton, Card, Qr, Text } from '@/shared/ui';
import { markDealShared } from '../queries/exchange';

/** The deal link as a code and as text. It holds no secret: whoever reads it can only see the terms. */
export function DealShare({ deal, name }: { deal: DealLink; name: string }) {
  const link = dealLink(deal);
  const toast = useToast((s) => s.show);
  return (
    <Card className="items-center">
      <Qr value={link} size={250} label={`QR code of this deal, for ${name}`} />
      <Text
        variant="sub"
        align="center"
      >{`Show ${name} this code, or send the link. Only their wallet can answer it.`}</Text>
      <ActionButton
        className="self-stretch"
        icon="link"
        variant="secondary"
        label="Send the deal link"
        onPress={() =>
          void shareText(link).then(
            (ok) => ok && (markDealShared(deal.hashlock, now()), toast('Deal link shared')),
          )
        }
      />
      <ActionButton
        className="self-stretch"
        icon="copy"
        variant="ghost"
        label="Copy the link"
        onPress={() =>
          void Clipboard.setStringAsync(link).then(
            () => (markDealShared(deal.hashlock, now()), toast('Deal link copied', 'info')),
          )
        }
      />
    </Card>
  );
}
