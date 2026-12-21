import { MailsIcon } from 'lucide-react';

import { SendConfirmationEmailForm } from '~/components/forms/send-confirmation-email';

export default function UnverifiedAccount() {
  return (
    <div className="w-screen max-w-lg px-4">
      <div className="flex items-start">
        <div className="mt-1 mr-4 hidden md:block">
          <MailsIcon className="h-10 w-10 text-primary" strokeWidth={2} />
        </div>
        <div className="">
          <h2 className="font-bold text-2xl md:text-4xl">Confirm email</h2>

          <p className="mt-4 text-muted-foreground">
            To gain access to your account, please confirm your email address by clicking on the confirmation link from
            your inbox.
          </p>

          <p className="mt-4 text-muted-foreground">
            If you don't find the confirmation link in your inbox, you can request a new one below.
          </p>

          <SendConfirmationEmailForm />
        </div>
      </div>
    </div>
  );
}
