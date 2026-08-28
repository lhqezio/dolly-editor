import type { JSX } from "react";
import { useState, useEffect, useCallback } from "react";
import { ToolcraftBadge } from "@openreel/ui";
import { ToolcraftButton as Button } from "@openreel/ui";
import { ToolcraftCard as Card } from "@openreel/ui";
import { ToolcraftClickableCard as ClickableCard } from "@openreel/ui";
import { ToolcraftHeading as Heading } from "@openreel/ui";
import { ToolcraftSelectableCard as SelectableCard } from "@openreel/ui";
import { ToolcraftText as Text } from "@openreel/ui";
import { Box, Smartphone, Monitor, Square, Film, FolderOpen } from "@/icons/lucide-compat";

import { DollyMark } from "../brand/DollyMark";
import { Icon } from "@/icons/Icon";
import {
  DESKTOP_FORMATS,
  startNewProject,
  startNewMotionProject,
  listRecentProjects,
  openRecentProject,
  type NewProjectFormat,
  type RecentEntry,
} from "./desktop-project-actions";
import { useUIStore } from "../../stores/ui-store";
import { openDollyProduction } from "../../services/dolly-production";

const FORMAT_ICONS: Record<string, React.ElementType> = {
  vertical: Smartphone,
  horizontal: Monitor,
  square: Square,
};

function formatDimensions(format: NewProjectFormat): string {
  return `${format.width} × ${format.height} · ${format.frameRate}fps`;
}

function formatSavedAt(savedAt: number): string {
  const date = new Date(savedAt);
  const diffDays = Math.floor((Date.now() - savedAt) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;
  return date.toLocaleDateString();
}

type ProjectMode = "edit" | "motion";

export function DesktopStartScreen(): JSX.Element {
  const [recents, setRecents] = useState<RecentEntry[]>([]);
  const [loadingRecents, setLoadingRecents] = useState<boolean>(true);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [projectMode, setProjectMode] = useState<ProjectMode>("edit");
  const [openingProduction, setOpeningProduction] = useState(false);
  const [productionError, setProductionError] = useState<string | null>(null);
  const setDesktopPage = useUIStore((state) => state.setDesktopPage);

  useEffect(() => {
    let active = true;
    listRecentProjects()
      .then((entries) => {
        if (active) setRecents(entries);
      })
      .catch(() => {
        if (active) setRecents([]);
      })
      .finally(() => {
        if (active) setLoadingRecents(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleOpenRecent = useCallback(async (saveId: string) => {
    setOpeningId(saveId);
    try {
      setDesktopPage("edit");
      await openRecentProject(saveId);
    } finally {
      setOpeningId(null);
    }
  }, [setDesktopPage]);

  const handleStartProject = useCallback((format: NewProjectFormat) => {
    if (projectMode === "motion") {
      setDesktopPage("motion");
      startNewMotionProject(format);
      return;
    }

    setDesktopPage("edit");
    startNewProject(format);
  }, [projectMode, setDesktopPage]);

  const formatModeLabel = projectMode === "motion" ? "Motion Creator" : "Video Editor";

  const handleOpenProduction = useCallback(async () => {
    setOpeningProduction(true);
    setProductionError(null);
    try {
      await openDollyProduction();
    } catch (error) {
      setProductionError(error instanceof Error ? error.message : "The Production could not be opened.");
    } finally {
      setOpeningProduction(false);
    }
  }, []);

  return (
    <div className="h-full overflow-y-auto bg-bg text-fg">
      <div className="mx-auto flex max-w-4xl flex-col gap-10 px-8 py-12">
        <section>
          <Card padding={5} className="border-accent/40 bg-accent-soft/20">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-accent text-accent-fg">
                  <FolderOpen size={22} aria-hidden />
                </span>
                <span>
                  <Heading level={2}>Continue from Dolly Studio</Heading>
                  <Text type="supporting" display="block" className="mt-1 max-w-xl">
                    Open a validated .dollyproduction package. Studio recordings remain read-only.
                  </Text>
                </span>
              </div>
              <Button
                label={openingProduction ? "Opening…" : "Open Dolly Production"}
                variant="primary"
                size="md"
                isDisabled={openingProduction}
                onClick={() => void handleOpenProduction()}
              />
            </div>
            {productionError ? (
              <Text type="supporting" display="block" className="mt-3 text-status-error">
                {productionError}
              </Text>
            ) : null}
          </Card>
        </section>

        <section>
          <div className="flex items-center gap-3">
            <DollyMark size={28} className="rounded-md" />
            <Heading level={1}>New Project</Heading>
          </div>
          <Text type="supporting" display="block" className="mt-1">
            Choose a workspace and format. You can change this later.
          </Text>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SelectableCard
              label="Video Editor"
              isSelected={projectMode === "edit"}
              onChange={() => setProjectMode("edit")}
              padding={5}
            >
              <div className="flex items-start gap-4">
                <span className="flex h-11 w-11 items-center justify-center rounded-md bg-accent-soft text-accent">
                  <Film size={22} aria-hidden />
                </span>
                <span>
                  <Text type="large" weight="bold" display="block">
                    Video Editor
                  </Text>
                  <Text type="supporting" display="block" className="mt-1">
                    Cut, trim, caption, color, and export quickly.
                  </Text>
                </span>
              </div>
            </SelectableCard>
            <SelectableCard
              label="Motion Creator"
              isSelected={projectMode === "motion"}
              onChange={() => setProjectMode("motion")}
              padding={5}
            >
              <div className="flex items-start gap-4">
                <span className="flex h-11 w-11 items-center justify-center rounded-md bg-accent text-accent-fg">
                  <Box size={22} aria-hidden />
                </span>
                <span>
                  <Text type="large" weight="bold" display="block">
                    Motion Creator
                  </Text>
                  <Text type="supporting" display="block" className="mt-1">
                    Design animated ads, lower thirds, app demos, and scene graphics.
                  </Text>
                </span>
              </div>
            </SelectableCard>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {DESKTOP_FORMATS.map((format) => {
              const FormatIcon = FORMAT_ICONS[format.id] ?? Film;
              return (
                <ClickableCard
                  key={format.id}
                  label={`${format.label} ${formatModeLabel}`}
                  onClick={() => handleStartProject(format)}
                  padding={5}
                >
                  <div className="relative flex flex-col items-start gap-3">
                    <Icon
                      name="plus.square"
                      size={16}
                      ariaHidden
                      className="absolute right-0 top-0 text-fg-muted"
                    />
                    <span className="flex h-11 w-11 items-center justify-center rounded-md bg-accent-soft text-accent">
                      <FormatIcon size={22} aria-hidden />
                    </span>
                    <Text type="large" weight="bold" display="block">
                      {format.label}
                    </Text>
                    <Text type="code" color="secondary" display="block">
                      {formatDimensions(format)}
                    </Text>
                    <ToolcraftBadge variant="success" label={formatModeLabel} />
                  </div>
                </ClickableCard>
              );
            })}
          </div>
        </section>

        <section>
          <Heading level={2} color="secondary">Recent</Heading>
          <Card className="mt-3" padding={0}>
            {loadingRecents ? (
              <Text type="supporting" display="block" className="px-4 py-6">
                Loading recent projects...
              </Text>
            ) : recents.length === 0 ? (
              <Text type="supporting" display="block" className="px-4 py-6">
                No recent projects yet. Start a new project above.
              </Text>
            ) : (
              <ul className="divide-y divide-border">
                {recents.map((entry) => (
                  <li key={entry.id} className="p-1.5">
                    <ClickableCard
                      label={`Open ${entry.name}`}
                      isDisabled={openingId === entry.id}
                      onClick={() => handleOpenRecent(entry.id)}
                      padding={2}
                      variant="transparent"
                    >
                      <div className="flex items-center gap-3">
                        <Icon name="clock" size={14} ariaHidden className="text-fg-muted" />
                        <span className="flex h-9 w-9 items-center justify-center rounded-md bg-bg-3 text-fg-muted">
                          <Film size={16} aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <Text type="body" weight="bold" display="block" maxLines={1}>
                            {entry.name}
                          </Text>
                          <Text type="supporting" display="block" className="mt-0.5">
                            {formatSavedAt(entry.savedAt)}
                          </Text>
                        </span>
                      </div>
                    </ClickableCard>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>
      </div>
    </div>
  );
}
