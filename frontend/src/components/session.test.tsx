import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { PermissionGate, SessionProvider } from "./session";
import type { Me } from "@/lib/types";

const user: Me = {
  id: "1",
  role: "MEMBER",
  memberId: "2",
  landingScreen: "books",
  permissions: [{ key: "books.read", scope: "ALL" }],
};

describe("PermissionGate", () => {
  it("shows a permitted action", () => {
    render(
      <SessionProvider user={user}>
        <PermissionGate permission="books.read">
          <button>Browse</button>
        </PermissionGate>
      </SessionProvider>,
    );
    expect(screen.getByRole("button", { name: "Browse" })).toBeTruthy();
  });
  it("hides a denied action", () => {
    render(
      <SessionProvider user={user}>
        <PermissionGate permission="loans.manage">
          <button>Lend</button>
        </PermissionGate>
      </SessionProvider>,
    );
    expect(screen.queryByRole("button", { name: "Lend" })).toBeNull();
  });
});
