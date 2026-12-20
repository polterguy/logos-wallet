import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { FormProvider, useForm } from 'react-hook-form';
import { errorText } from '@/shared/api/errors';
import { useCurrentEconomy } from '@/shared/db/hooks';
import { FormInput } from '@/shared/forms';
import { hostOf } from '@/shared/lib/format';
import { useToast } from '@/shared/stores/toast';
import { ActionButton, Notice, Screen } from '@/shared/ui';
import { useSignIn } from '../queries/operator';
import { signInSchema } from '../schemas/operator';

export function SignInScreen() {
  const economy = useCurrentEconomy();
  const signIn = useSignIn();
  const toast = useToast((s) => s.show);
  const form = useForm({
    resolver: zodResolver(signInSchema),
    defaultValues: { server: economy?.home ?? '', username: '', password: '' },
  });
  const submit = form.handleSubmit(async (v) => {
    try {
      await signIn.mutateAsync(v);
      form.reset();
      toast(`Signed in to ${hostOf(v.server)}`);
      router.replace('/operator');
    } catch (e) {
      form.setError('password', { message: errorText(e) });
    }
  });
  return (
    <Screen
      title="Magic sign-in"
      subtitle="For server administrators"
      back
      footer={
        <ActionButton label="Sign in" loading={form.formState.isSubmitting} onPress={() => void submit()} />
      }
    >
      <Notice tone="info" icon="server">
        Operator tools need your Magic login, not a key. None of them can move money or change the elders.
      </Notice>
      <FormProvider {...form}>
        <FormInput name="server" label="Server" required mono keyboardType="url" placeholder="https://" />
        <FormInput name="username" label="Username" required autoComplete="username" />
        <FormInput
          name="password"
          label="Password"
          required
          password
          autoComplete="current-password"
          helper="Sent only to this server, and not kept. The login it gives back is kept in secure storage."
        />
      </FormProvider>
    </Screen>
  );
}
