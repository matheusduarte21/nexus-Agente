import {
  StateGraph,
  START,
  END,
} from '@langchain/langgraph';

import {
  observeStage,
} from 'src/platform/observability/telemetry';

import {
  AgentState,
} from './agent.state';

import type {
  AgentGraphState,
} from './agent.state';

import {
  AgentTools,
} from '../tools/agent-tools';

import {
  composeAgentReply,
} from '../response/compose-agent-reply';

import type {
  CustomerIdentity,
} from '../../../auth';

import type {
  AgentQuery,
  AgentRun,
  AgentContext,
} from '../../application/agent-query';

import type {
  AgentModel,
} from '../../application/ports/agent-model.port';

import {
  UNAVAILABLE_REPLY,
} from '../const/compose-const.reply';

export class LangGraphAgent implements AgentQuery {
  constructor(
    private readonly model: AgentModel,
    private readonly tools: AgentTools,
  ) { }

  public async execute(
    customer: CustomerIdentity,
    message: string,
    context?: AgentContext,
  ): Promise<AgentRun> {
    if (
      typeof message !== 'string' ||
      !message.trim() ||
      message.length > 4000 ||
      !customer.customerId
    ) {
      const result = {
        kind: 'invalid_tool',
      } as const;

      return {
        result,

        reply: await composeAgentReply(
          this.model,
          '',
          result,
        ),
      };
    }

    const trustedCustomer = Object.freeze({
      customerId: customer.customerId,
    });

    const signal = AbortSignal.timeout(30_000);

    const history = context?.history ?? [];

    try {
      const graph = new StateGraph(AgentState)

        .addNode('model', async (state: AgentGraphState) => {
          signal.throwIfAborted();

          const selection = await observeStage('model', () =>
            this.model.selectTool(
              state.message,
              state.history,
              signal,
              context?.lastOrderId ?? undefined,
            ),
          );

          return {
            selection,
          };
        })

        .addNode('tools', async (state: AgentGraphState) => {
          signal.throwIfAborted();

          const result = await observeStage('tool', () =>
            this.tools.execute(
              state.selection,
              trustedCustomer,
              context,
            ),
          );

          signal.throwIfAborted();

          return {
            result,
          };
        })

        .addNode('answer', async (state: AgentGraphState) => {
          signal.throwIfAborted();

          const reply = await observeStage('answer', () =>
            composeAgentReply(
              this.model,
              state.message,
              state.result,
              signal,
              state.history,
            ),
          );

          signal.throwIfAborted();

          return {
            reply,
          };
        })

        .addNode('conversation', async (state: AgentGraphState) => {
          signal.throwIfAborted();

          const result = {
            kind: 'conversation',
          } as const;

          const reply = await observeStage('answer', () =>
            composeAgentReply(
              this.model,
              state.message,
              result,
              signal,
              state.history,
            ),
          );

          signal.throwIfAborted();

          return {
            result,
            reply,
          };
        })

        .addEdge(START, 'model')

        .addConditionalEdges(
          'model',

          (state: AgentGraphState) =>
            state.selection.kind === 'none'
              ? 'conversation'
              : 'tools',

          {
            conversation: 'conversation',
            tools: 'tools',
          },
        )

        .addEdge('tools', 'answer')

        .addEdge('answer', END)

        .addEdge('conversation', END)

        .compile();

      const state = await graph.invoke(
        {
          message: message.trim(),

          history,

          selection: {
            kind: 'none',
          },

          result: {
            kind: 'no_tool',
          },

          reply: UNAVAILABLE_REPLY,
        },
        {
          recursionLimit: 8,
          signal,
        },
      );

      return {
        result: state.result,
        reply: state.reply,
      };
    } catch {
      return {
        result: {
          kind: 'unavailable',
        },

        reply: UNAVAILABLE_REPLY,
      };
    }
  }
}