/**
 * Compile-time equality check between two types.
 *
 * Resolves to `true` when `A` and `B` are mutually assignable, `false`
 * otherwise. Used by `@legible/validators` to prove that `z.infer<typeof X>`
 * matches the hand-authored type for the same entity.
 */
export type Equals<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

/**
 * Compile-time assertion that `T` is exactly `true`. Use with `Equals`:
 *
 *   type _ = AssertTrue<Equals<MyType, z.infer<typeof MySchema>>>;
 *
 * Triggers a TypeScript error if the constraint does not hold.
 */
export type AssertTrue<T extends true> = T;
