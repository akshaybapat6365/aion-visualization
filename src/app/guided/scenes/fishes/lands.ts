/* The land of each of the six steps, in their order. */

import type { LandPlan } from './land';
import { HARBOR_LAND } from './land1';
import { TOP_LAND } from './land2';
import { SCHOLAR_LAND } from './land3';
import { ATLAS_LAND } from './land4';
import { GULF_LAND } from './land5';
import { LATE_LAND } from './land6';

export const LANDS: readonly LandPlan[] = [HARBOR_LAND, TOP_LAND, SCHOLAR_LAND, ATLAS_LAND, GULF_LAND, LATE_LAND];
