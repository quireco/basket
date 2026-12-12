import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router";
import { Account } from "./screens/Account";
import { Browse } from "./screens/Browse";
import { Cart } from "./screens/Cart";
import { Checkout } from "./screens/Checkout";
import { Confirmation } from "./screens/Confirmation";
import { SignIn } from "./screens/SignIn";

export function App() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="mx-auto flex min-h-dvh max-w-[430px] flex-col bg-surface sm:shadow-[0_0_0_1px_var(--color-line),0_8px_40px_oklch(0_0_0/0.06)]">
      <Routes>
        <Route path="/" element={<Browse />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/order/:number" element={<Confirmation />} />
        <Route path="/sign-in" element={<SignIn />} />
        <Route path="/account" element={<Account />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}
