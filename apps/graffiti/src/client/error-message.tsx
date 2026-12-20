export type ErrorMessageProps = {
  status: number;
  heading: string;
  message: string;
  reference?: string;
};

export const ErrorMessage = ({ status, heading, message, reference }: ErrorMessageProps) => (
  <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-3 px-4">
    <p className="text-sm font-medium text-muted-foreground">{status}</p>
    <h1 className="text-3xl font-semibold">{heading}</h1>
    <p className="text-muted-foreground">{message}</p>
    {reference && <p className="text-xs text-muted-foreground">Reference: {reference}</p>}
    <a className="mt-4 text-sm font-medium text-primary underline-offset-4 hover:underline" href="/">
      Go home
    </a>
  </main>
);
