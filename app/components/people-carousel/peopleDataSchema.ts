import { isPeopleMajorTag, type PeopleMajorTag } from "./peopleCategories";

export type SourcePerson = {
  studentId: string;
  name: string;
  email?: string;
  majorTag: PeopleMajorTag;
  projectNo: number;
  projectTitle?: string;
  authorOrder?: number;
};

function assertObject(
  value: unknown,
  context: string,
): asserts value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new TypeError(`${context} must be an object`);
  }
}

function assertSourcePerson(
  value: unknown,
  index: number,
): asserts value is SourcePerson {
  assertObject(value, `Person at index ${index}`);

  if (typeof value.studentId !== "string" || value.studentId.length === 0) {
    throw new TypeError(`Person at index ${index}.studentId must be a string`);
  }

  if (typeof value.name !== "string" || value.name.length === 0) {
    throw new TypeError(`Person at index ${index}.name must be a string`);
  }

  if ("phone" in value) {
    throw new TypeError(`Person at index ${index} contains a private phone field`);
  }
  if (value.email !== undefined && (
    typeof value.email !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email) ||
    /(?:01[016789]|\+82[ -]?1[016789])[ .-]?\d{3,4}[ .-]?\d{4}/.test(value.email)
  )) {
    throw new TypeError(
      `Person at index ${index}.email must be a public contact address`,
    );
  }

  if (typeof value.majorTag !== "number" || !isPeopleMajorTag(value.majorTag)) {
    throw new TypeError(`Person at index ${index}.majorTag must be 1 or 2`);
  }

  if (
    typeof value.projectNo !== "number" ||
    !Number.isInteger(value.projectNo)
  ) {
    throw new TypeError(
      `Person at index ${index}.projectNo must be an integer`,
    );
  }

  if (
    value.projectTitle !== undefined &&
    typeof value.projectTitle !== "string"
  ) {
    throw new TypeError(
      `Person at index ${index}.projectTitle must be a string when provided`,
    );
  }

  if (value.authorOrder !== undefined) {
    if (
      typeof value.authorOrder !== "number" ||
      !Number.isInteger(value.authorOrder)
    ) {
      throw new TypeError(
        `Person at index ${index}.authorOrder must be an integer when provided`,
      );
    }
  }
}

export function parsePeopleRoster(value: unknown): SourcePerson[] {
  if (!Array.isArray(value)) {
    throw new TypeError("People data must be an array");
  }

  value.forEach(assertSourcePerson);

  return value;
}
