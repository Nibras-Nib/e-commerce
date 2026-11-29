// @ts-check
import path from 'node:path';

import { createDefaultEsmPreset } from 'ts-jest';

/**
 * One Jest project per workspace, so each test compiles with that workspace's tsconfig.
 * Unit tests live next to the file they test as *.test.ts (see docs/testing.md).
 * @param {string} name
 * @returns {import('jest').Config}
 */
function workspace(name) {
  const rootDir = path.join(import.meta.dirname, name);
  return {
    ...createDefaultEsmPreset({ tsconfig: path.join(rootDir, 'tsconfig.json') }),
    displayName: name,
    rootDir,
    testEnvironment: 'node',
    testMatch: ['<rootDir>/src/**/*.test.ts'],
    // nodenext imports keep their .js extension; map them back to the .ts source
    moduleNameMapper: { '^(\\.{1,2}/.*)\\.js$': '$1' },
    // No mock state leaks between tests
    clearMocks: true,
    restoreMocks: true,
  };
}

/** @type {import('jest').Config} */
export default {
  projects: [workspace('shared'), workspace('server')],
};
