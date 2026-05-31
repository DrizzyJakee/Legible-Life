import { CATEGORY_VALUES } from '@legible/types';
import { z } from 'zod';

export const CategorySchema = z.enum(CATEGORY_VALUES);
