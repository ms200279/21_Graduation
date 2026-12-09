import { describe, expect, it } from "vitest";

import { getMemberDetailPath, getProjectDetailPath } from "@/app/utils/routes";

import {
  getProjectAuthors,
  GRADUATION_COMMITTEE_STUDENT_IDS,
  GRADUATION_COMMITTEE_TITLES,
  PEOPLE_CAROUSEL_ITEMS,
} from "./items";

describe("PEOPLE_CAROUSEL_ITEMS", () => {
  it("sorts the roster by Korean name and fills contact fields", () => {
    const names = PEOPLE_CAROUSEL_ITEMS.map((person) => person.name);

    expect(PEOPLE_CAROUSEL_ITEMS).toHaveLength(98);
    expect(names).toEqual(
      [...names].sort((left, right) => left.localeCompare(right, "ko")),
    );
    expect(PEOPLE_CAROUSEL_ITEMS[0]).toMatchObject({
      id: "1",
      name: "공건호",
      email: expect.stringContaining("@"),
      role: "Industrial Design",
      categoryId: "industrial-design",
      photoSrc: encodeURI("/people/2023192001_공건호.png"),
      projectNo: 1,
      projectTitle: "ICY:CLE",
      projectHref: getProjectDetailPath(1),
      memberHref: getMemberDetailPath(0),
      authorOrder: 1,
    });
    expect(
      PEOPLE_CAROUSEL_ITEMS.find((person) => person.name === "곽영경"),
    ).toMatchObject({
      email: expect.stringContaining("@"),
      role: "Media Design",
      categoryId: "media-design",
      photoSrc: encodeURI("/people/2023194001_곽영경.png"),
    });
    expect(
      PEOPLE_CAROUSEL_ITEMS.filter((person) => person.name === "김은서").map(
        (person) => person.photoSrc,
      ),
    ).toEqual([
      encodeURI("/people/2023192005_김은서.png"),
      encodeURI("/people/2023192037_김은서.png"),
    ]);
    expect(
      PEOPLE_CAROUSEL_ITEMS.find((person) => person.name === "문기돈")
        ?.photoSrc,
    ).toBeUndefined();
  });

  it("links each person to their project and groups team authors", () => {
    expect(getProjectAuthors(1).map((person) => person.name)).toEqual([
      "공건호",
      "이채원",
    ]);
    expect(getProjectAuthors(1).map((person) => person.memberHref)).toEqual([
      getMemberDetailPath(0),
      PEOPLE_CAROUSEL_ITEMS.find((person) => person.name === "이채원")
        ?.memberHref,
    ]);
    expect(getProjectAuthors(2).map((person) => person.name)).toEqual([
      "곽영경",
    ]);
    expect(getProjectAuthors(62).map((person) => person.name)).toEqual([
      "조세빈",
      "신진경",
      "조희연",
    ]);
  });

  it("marks graduation committee cards by student id", () => {
    const committeeMembers = PEOPLE_CAROUSEL_ITEMS.filter(
      (person) => person.isGraduationCommittee,
    );

    expect(GRADUATION_COMMITTEE_STUDENT_IDS.size).toBe(11);
    expect(committeeMembers).toHaveLength(11);
    expect(new Set(committeeMembers.map((person) => person.name))).toEqual(
      new Set([
        "김민석",
        "김세훈",
        "김은서",
        "김지효",
        "박민수",
        "송민철",
        "신채희",
        "이새연",
        "조세빈",
        "조희연",
        "채종은",
      ]),
    );
    expect(
      PEOPLE_CAROUSEL_ITEMS.filter((person) => person.name === "김은서").map(
        (person) => ({
          projectNo: person.projectNo,
          isGraduationCommittee: person.isGraduationCommittee,
          committeeTitle: person.committeeTitle,
        }),
      ),
    ).toEqual([
      {
        projectNo: 50,
        isGraduationCommittee: false,
        committeeTitle: undefined,
      },
      {
        projectNo: 48,
        isGraduationCommittee: true,
        committeeTitle: "총무팀장",
      },
    ]);
    expect(
      PEOPLE_CAROUSEL_ITEMS.find((person) => person.name === "이새연")
        ?.committeeTitle,
    ).toBe("위원장");
    expect(
      PEOPLE_CAROUSEL_ITEMS.find((person) => person.name === "김민석")
        ?.committeeTitle,
    ).toBe("웹사이트팀장");
    expect(
      PEOPLE_CAROUSEL_ITEMS.some((person) => person.name === "김지윤"),
    ).toBe(false);
    expect(Object.keys(GRADUATION_COMMITTEE_TITLES)).toHaveLength(11);
  });
});
