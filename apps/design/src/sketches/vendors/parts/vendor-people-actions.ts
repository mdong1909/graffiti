const succeed = async () => await Promise.resolve(undefined);

/** Each says that it worked, and changes nothing. */
export const VENDOR_PEOPLE_ACTIONS = {
  onInvite: succeed,
  onResend: succeed,
  onWithdraw: succeed,
  onEndPerson: succeed,
  onEndAll: succeed,
  onShareAgain: succeed,
};
