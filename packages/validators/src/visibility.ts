import { VISIBILITY_VALUES } from '@legible/types';
import { z } from 'zod';

export const VisibilitySchema = z.enum(VISIBILITY_VALUES);
