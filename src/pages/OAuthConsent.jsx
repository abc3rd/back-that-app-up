import React from "react";
import { ShieldCheck } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";

// Sovereign build: the old platform's MCP OAuth consent backend did not
// migrate. This route stays so old links land on an honest explanation
// instead of a dead call.
export default function OAuthConsent() {
  return (
    <AuthLayout icon={ShieldCheck} title="Authorize access">
      <div className="p-3 rounded-lg bg-muted text-sm">
        AI-client authorization for this app has not been migrated yet
        (phase two). Nothing was granted. Sign in normally to use
        Back That App Up.
      </div>
    </AuthLayout>
  );
}
