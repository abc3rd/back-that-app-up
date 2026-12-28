import React, { useState } from 'react';
import { Trash2, GraduationCap } from 'lucide-react';
import {
  AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogHeader,
  AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction,
} from '@/components/ui/alert-dialog';
import SettingSection from './SettingSection';
import { resetOnboarding } from '@/lib/deviceSetup';

const DELETE_PAGE = 'https://syncloudconnect.info/policies/omega-ui/delete-account/';

export default function AccountSection() {
  const [open, setOpen] = useState(false);

  return (
    <SettingSection title="Account" description="Account and data controls">
      <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4">
        <div className="flex items-center gap-2 text-primary">
          <GraduationCap className="h-4 w-4" />
          <h3 className="font-medium">Setup guide</h3>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">New to the app? Walk through the quick setup and how-it-works explainer again.</p>
        <button
          onClick={() => { resetOnboarding(); window.location.href = '/onboarding'; }}
          className="mt-3 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          Replay setup guide
        </button>
      </div>
      <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
        <div className="flex items-center gap-2 text-destructive">
          <Trash2 className="h-4 w-4" />
          <h3 className="font-medium">Delete Account</h3>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">Ask us to delete your account and everything saved in it. Local captures in this browser are not affected.</p>
        <AlertDialog open={open} onOpenChange={setOpen}>
          <AlertDialogTrigger asChild>
            <button className="mt-3 rounded-full bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground">Delete Account</button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete your account?</AlertDialogTitle>
              <AlertDialogDescription>Ask us on our delete-account page, from the email address on your account. We delete your account and everything saved in it within 30 days. You can't undo this.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction asChild><a href={DELETE_PAGE} target="_blank" rel="noreferrer">Open the page</a></AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </SettingSection>
  );
}