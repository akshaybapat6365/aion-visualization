import { defineConfig, mergeConfig } from 'vitest/config';

import viteConfig from './vite.config';

// The scene tests draw whole pictures, so a busy machine needs more than the usual five seconds.
export default mergeConfig(viteConfig, defineConfig({ test: { testTimeout: 30_000 } }));
