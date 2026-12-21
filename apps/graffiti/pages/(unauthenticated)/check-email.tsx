import { Button } from '@graffiti/ui/primitives/button';
import { Link } from '@void/react';

export default function CheckEmailPage() {
  return (
    <div className="w-screen max-w-lg px-4">
      <div className="w-full">
        <h1 className="font-semibold text-4xl">Email sent!</h1>

        <p className="mt-2 mb-4 text-muted-foreground text-sm">
          A password reset email has been sent, if you have an account you should see it in your inbox shortly.
        </p>

        <Button asChild>
          <Link href="/signin">Return to sign in</Link>
        </Button>
      </div>
    </div>
  );
}
