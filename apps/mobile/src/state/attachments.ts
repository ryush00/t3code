import { createAttachmentEnvironmentAtoms } from "@t3tools/client-runtime/state/attachments";
import type { AtomCommand } from "@t3tools/client-runtime/state/runtime";
import {
  type AuthEnvironmentScope,
  AuthOrchestrationOperateScope,
  AuthSourceControlWriteScope,
  EnvironmentAuthorizationError,
} from "@t3tools/contracts/auth";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import * as Effect from "effect/Effect";
import { msg } from "gt-react-native";
import { withI18nMessage } from "@t3tools/client-runtime/errors";

import { connectionAtomRuntime } from "../connection/runtime";
import { readEnvironmentScope } from "./session";

const denial = msg("This connection cannot change attachments.");

function requireAttachmentWriteAccess<W extends { readonly environmentId: EnvironmentId }, A, E>(
  command: AtomCommand<W, A, E>,
  resolveScope: (input: W) => AuthEnvironmentScope = () => AuthOrchestrationOperateScope,
): AtomCommand<W, A, E | EnvironmentAuthorizationError> {
  return {
    ...command,
    run: (registry, input) =>
      Effect.suspend((): Effect.Effect<A, E | EnvironmentAuthorizationError> => {
        const requiredScope = resolveScope(input);
        return readEnvironmentScope(input.environmentId, requiredScope)
          ? command.run(registry, input)
          : Effect.fail(
              withI18nMessage(
                new EnvironmentAuthorizationError({
                  message: denial,
                  requiredScope,
                }),
                denial,
              ),
            );
      }),
  };
}

const commands = createAttachmentEnvironmentAtoms(connectionAtomRuntime);
export const attachmentEnvironment = {
  createUploadUrl: requireAttachmentWriteAccess(commands.createUploadUrl, (call) =>
    call.input.type === "pull-request"
      ? AuthSourceControlWriteScope
      : AuthOrchestrationOperateScope,
  ),
  remove: requireAttachmentWriteAccess(commands.remove),
  checkHttpOrigin: commands.checkHttpOrigin,
};
