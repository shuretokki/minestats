export default {
  meta: { name: "strict-typescript" },
  rules: {
    "no-angle-bracket-assertions": {
      create(context) {
        return {
          TSTypeAssertion(node) {
            context.report({
              node,
              message: "Use a type annotation, narrowing, or `as const`.",
            });
          },
        };
      },
    },
    "prefer-result": {
      create(context) {
        return {
          ThrowStatement(node) {
            context.report({
              node,
              message: "Return a neverthrow Result or ResultAsync.",
            });
          },
          CatchClause(node) {
            context.report({
              node,
              message: "Use neverthrow fromThrowable or fromPromise.",
            });
          },
        };
      },
    },
  },
};
