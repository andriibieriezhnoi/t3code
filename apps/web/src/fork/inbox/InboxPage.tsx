import { useAtomValue } from "@effect/atom-react";
import { scopeProjectRef } from "@t3tools/client-runtime/environment";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useGT } from "gt-react";
import { InboxIcon, SquarePenIcon } from "lucide-react";

import { isElectron } from "~/env";
import { useNewThreadHandler } from "~/hooks/useHandleNewThread";
import { useSidebarProjectGroups } from "~/hooks/useSidebarProjectGroups";
import { readNewThreadProjectRef } from "~/lib/newThreadProject";
import { environmentThreadShells } from "~/state/threads";
import { PageEmptyState } from "~/components/PageEmptyState";
import { ProjectFavicon } from "~/components/ProjectFavicon";
import { Button } from "~/components/ui/button";
import { ScrollArea } from "~/components/ui/scroll-area";
import { SidebarInset } from "~/components/ui/sidebar";
import {
  WorkspaceBreadcrumb,
  WorkspaceBreadcrumbItem,
  WorkspaceBreadcrumbText,
} from "~/components/WorkspaceBreadcrumb";
import { WorkspacePageContainer } from "~/components/WorkspacePageContainer";
import { WorkspacePageHeader } from "~/components/WorkspacePageHeader";
import { InboxSection } from "./InboxSection";
import { resolveThreadActivity } from "./projectActivity.logic";
import { ReviewLine } from "./ReviewLine";
import { RunningThread } from "./RunningThread";
import { projectGroupsByRef, projectRefKey, useWaitingThreads } from "./useWaitingThreads";
import { WaitingList } from "./WaitingList";

/** What waits for the user across projects, or also what runs and is in review in the one `?project=` names. */
export function InboxPage() {
  const gt = useGT();
  const navigate = useNavigate();
  const newThread = useNewThreadHandler();
  const { project: projectKey } = useSearch({ from: "/_chat/inbox" });
  const groups = useSidebarProjectGroups();
  const allWaiting = useWaitingThreads();
  const allThreads = useAtomValue(environmentThreadShells.quietThreadShellsAtom);
  const groupByRef = projectGroupsByRef(groups);
  const project = groups.find((group) => group.projectKey === projectKey);
  const inScope = (ref: { readonly environmentId: string; readonly projectId: string }) =>
    project === undefined || groupByRef.get(projectRefKey(ref)) === project;
  const waiting = allWaiting.filter((entry) => inScope(entry.thread));
  const elsewhere = allWaiting.length - waiting.length;
  const activity = resolveThreadActivity(allThreads.filter(inScope));
  const running = project === undefined ? [] : activity.running;
  const reviews = project === undefined ? [] : activity.reviews;

  return (
    <SidebarInset className="h-dvh min-h-0 overflow-hidden overscroll-y-none">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">
        <WorkspacePageHeader electron={isElectron} className="border-b">
          <WorkspaceBreadcrumb ariaLabel={gt`Inbox breadcrumb`} className="flex-1">
            <WorkspaceBreadcrumbItem current>
              {project ? (
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <ProjectFavicon project={project} className="size-4" />
                  <WorkspaceBreadcrumbText>{project.displayName}</WorkspaceBreadcrumbText>
                </span>
              ) : (
                <WorkspaceBreadcrumbText>{gt`Waiting on you`}</WorkspaceBreadcrumbText>
              )}
            </WorkspaceBreadcrumbItem>
          </WorkspaceBreadcrumb>
          {elsewhere > 0 ? (
            <Button size="sm" variant="ghost" onClick={() => void navigate({ to: "/inbox" })}>
              {gt`${{ count: elsewhere }} more in other projects`}
            </Button>
          ) : null}
        </WorkspacePageHeader>
        <ScrollArea className="min-h-0 flex-1">
          <WorkspacePageContainer>
            {waiting.length > 0 ? (
              <WaitingList
                waiting={waiting}
                projectByRef={groupByRef}
                namesProject={project === undefined}
              />
            ) : running.length + reviews.length === 0 ? (
              <PageEmptyState
                className="py-10"
                icon={<InboxIcon />}
                title={gt`Nothing is waiting on you`}
                description={gt`Questions and approvals from your agents show up here.`}
              >
                {project ? (
                  <Button
                    size="sm"
                    onClick={() =>
                      void newThread(
                        readNewThreadProjectRef(scopeProjectRef(project.environmentId, project.id)),
                      )
                    }
                  >
                    <SquarePenIcon />
                    {gt`New thread`}
                  </Button>
                ) : null}
              </PageEmptyState>
            ) : null}
            {running.length > 0 ? (
              <InboxSection title={gt`Running`}>
                <div className="-mx-2.5 flex flex-col">
                  {running.map((entry) => (
                    <RunningThread
                      key={`${entry.thread.environmentId}:${entry.thread.id}`}
                      entry={entry}
                    />
                  ))}
                </div>
              </InboxSection>
            ) : null}
            {reviews.length > 0 ? (
              <InboxSection title={gt`In review`}>
                <div className="-mx-2.5 flex flex-col">
                  {reviews.map((review) => (
                    <ReviewLine key={review.link.url} review={review} />
                  ))}
                </div>
              </InboxSection>
            ) : null}
          </WorkspacePageContainer>
        </ScrollArea>
      </div>
    </SidebarInset>
  );
}
