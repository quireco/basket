import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { fetchSession, signIn as signInRequest, signOut as signOutRequest, signUp as signUpRequest, type Account } from "./api";

type AccountContextValue = {
  // undefined while the first session check runs; null when signed out.
  account: Account | null | undefined;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AccountContext = createContext<AccountContextValue | null>(null);

// The session is a cookie the API set, so it survives a reload even though the cart does not.
export function AccountProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Account | null | undefined>(undefined);

  useEffect(() => {
    let current = true;
    fetchSession().then(
      (found) => current && setAccount(found),
      () => current && setAccount(null),
    );
    return () => {
      current = false;
    };
  }, []);

  const value = useMemo<AccountContextValue>(
    () => ({
      account,
      signIn: async (email, password) => setAccount(await signInRequest(email, password)),
      signUp: async (name, email, password) => setAccount(await signUpRequest(name, email, password)),
      signOut: async () => {
        await signOutRequest();
        setAccount(null);
      },
    }),
    [account],
  );

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount() {
  const value = useContext(AccountContext);
  if (!value) throw new Error("useAccount must be used inside AccountProvider");
  return value;
}
