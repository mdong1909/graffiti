import backgroundPattern from '@graffiti/assets/images/background-pattern.png';
import { Button } from '@graffiti/ui/primitives/button';
import { Link, useRouter } from '@void/react';
import { motion } from 'framer-motion';
import { ChevronLeft } from 'lucide-react';

type ErrorCodeMap = Record<number, { subHeading: string; heading: string; message: string }>;

export type GenericErrorLayoutProps = {
  children?: React.ReactNode;
  errorCode?: number;
  errorCodeMap?: ErrorCodeMap;
  /**
   * The primary button to display. If left as undefined, the default home link will be displayed.
   *
   * Set to null if you want no button.
   */
  primaryButton?: React.ReactNode | null;

  /**
   * The secondary button to display. If left as undefined, the default back button will be displayed.
   *
   * Set to null if you want no button.
   */
  secondaryButton?: React.ReactNode | null;
};

export const defaultErrorCodeMap: ErrorCodeMap = {
  404: {
    subHeading: '404 not found',
    heading: 'Oops! Something went wrong.',
    message: 'The page you are looking for was moved, removed, renamed or might never have existed.',
  },
  500: {
    subHeading: '500 Internal Server Error',
    heading: 'Oops! Something went wrong.',
    message: 'An unexpected error occurred.',
  },
};

export const GenericErrorLayout = ({
  children,
  errorCode,
  errorCodeMap = defaultErrorCodeMap,
  primaryButton,
  secondaryButton,
}: GenericErrorLayoutProps) => {
  const router = useRouter();
  const { subHeading, heading, message } = errorCodeMap[errorCode || 500] ?? defaultErrorCodeMap[500];

  return (
    <div className="fixed inset-0 z-0 flex h-screen w-screen items-center justify-center">
      <div className="absolute -inset-24 -z-10">
        <motion.div
          className="flex h-full w-full items-center justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.8, transition: { duration: 0.5, delay: 0.5 } }}
        >
          <img
            src={backgroundPattern}
            alt="background pattern"
            className="-mt-[15vh] -ml-[50vw] h-full scale-100 object-cover md:scale-100 lg:scale-[100%] dark:contrast-[70%] dark:invert dark:sepia"
            style={{
              mask: 'radial-gradient(rgba(255, 255, 255, 1) 0%, transparent 80%)',
              WebkitMask: 'radial-gradient(rgba(255, 255, 255, 1) 0%, transparent 80%)',
            }}
          />
        </motion.div>
      </div>

      <div className="inset-0 mx-auto flex h-full flex-grow items-center justify-center px-6 py-32">
        <div>
          <p className="font-semibold text-muted-foreground">{subHeading}</p>

          <h1 className="mt-3 font-bold text-2xl md:text-3xl">{heading}</h1>

          <p className="mt-4 text-muted-foreground text-sm">{message}</p>

          <div className="mt-6 flex gap-x-2.5 gap-y-4 md:items-center">
            {secondaryButton ||
              (secondaryButton !== null && (
                <Button
                  variant="ghost"
                  className="w-32"
                  onClick={() => {
                    void window.history.back();
                  }}
                >
                  <ChevronLeft className="mr-2 h-4 w-4" />
                  Go Back
                </Button>
              ))}

            {primaryButton ||
              (primaryButton !== null && (
                <Button asChild>
                  <Link href="/">Home</Link>
                </Button>
              ))}

            {children}
          </div>
        </div>
      </div>
    </div>
  );
};
