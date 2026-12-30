import { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import { describe, expect, it } from "vite-plus/test";

import {
  assignGroup,
  justAddedGroups,
  limitListQueries,
  reconcileSpace,
  type SpaceByProject,
} from "./spaces.logic";

const environmentId = EnvironmentId.make("local");
const group = (name: string, isScratch?: true) => {
  const id = ProjectId.make(name);
  return {
    projectKey: `key-${name}`,
    isScratch,
    memberProjects: [
      { environmentId, id, title: name, isScratch, createdAt: "2026-01-01T00:00:00.000Z" },
    ],
    memberProjectRefs: [{ environmentId, projectId: id }],
  };
};
const [client, shop, bot, scratch] = [
  group("client"),
  group("shop"),
  group("bot"),
  group("scratch", true),
];
const groups = [client, shop, bot, scratch];
const assigned: SpaceByProject = assignGroup({}, bot, "personal");

describe("reconcileSpace", () => {
  it("fills an open space's scope with its projects and the threads without one", () => {
    const next = reconcileSpace(assigned, groups, {
      current: "work",
      showsAll: true,
      scopeKeys: [],
    });
    expect(next.scopeKeys).toEqual(["key-client", "key-shop", "key-scratch"]);
    expect(reconcileSpace(assigned, groups, next)).toEqual(next);
    expect(reconcileSpace(assigned, groups, next).scopeKeys).toBe(next.scopeKeys);
  });

  it("opens the other space when a thread of it widens the scope", () => {
    expect(
      reconcileSpace(assigned, groups, {
        current: "work",
        showsAll: true,
        scopeKeys: ["key-client", "key-shop", "key-scratch", "key-bot"],
      }),
    ).toEqual({
      current: "personal",
      showsAll: true,
      scopeKeys: ["key-bot", "key-scratch"],
    });
  });

  it("shows the whole space again once its last picked project leaves", () => {
    expect(
      reconcileSpace(assigned, groups, { current: "personal", showsAll: false, scopeKeys: [] }),
    ).toEqual({ current: "personal", showsAll: true, scopeKeys: ["key-bot", "key-scratch"] });
  });

  it("leaves the scope alone while every space shows", () => {
    const selection = { current: null, showsAll: true, scopeKeys: ["key-bot", "key-client"] };
    expect(reconcileSpace(assigned, groups, selection)).toBe(selection);
  });
});

it("takes only fresh projects without a space as just added", () => {
  const now = Date.parse("2026-01-01T00:01:00.000Z");
  expect(justAddedGroups(assigned, groups, now)).toEqual([client, shop]);
  expect(justAddedGroups(assigned, groups, now + 3_600_000)).toEqual([]);
});

it("names the space's projects in a pull-request read that covered the whole environment", () => {
  const projects = [client, shop, bot].flatMap((entry) => entry.memberProjects);
  const inWork = (project: { readonly id: ProjectId }) => project.id !== "bot";
  expect(limitListQueries([{ environmentId }], projects, inWork)).toEqual([
    { environmentId, projectIds: ["client", "shop"] },
  ]);
  expect(limitListQueries([{ environmentId }], projects, () => false)).toEqual([]);
  expect(limitListQueries([{ environmentId }], projects, () => true)).toEqual([{ environmentId }]);
});
