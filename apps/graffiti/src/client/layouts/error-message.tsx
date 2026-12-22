import classes from "./error-message.module.css";

export type ErrorMessageProps = {
  status: number;
  heading: string;
  message: string;
  reference?: string;
};

export const ErrorMessage = ({ status, heading, message, reference }: ErrorMessageProps) => (
  <main className={classes.main}>
    <p className={classes.status}>{status}</p>
    <h1 className={classes.heading}>{heading}</h1>
    <p className={classes.message}>{message}</p>
    {reference && <p className={classes.reference}>Reference: {reference}</p>}
    <a className={classes.home} href="/">
      Go home
    </a>
  </main>
);
