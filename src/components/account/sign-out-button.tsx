import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SignOutButton() {
  return (
    <form action="/auth/signout" method="post">
      <Button type="submit" variant="glass">
        <LogOut aria-hidden />
        Log out
      </Button>
    </form>
  );
}
