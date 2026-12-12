import {z} from 'zod';
export const name='@local/dsh-action-card-starter';
export const inject=['actionCards','skills'];
export function apply(ctx){
  const action='starter.review',skill='review-workspace-example';
  ctx.effect(()=>ctx.skills.register({name:skill,source:'runtime',
    description:'应用户要求，演示如何确认已检查工作区规则。不会修改文件。',
    content:'Only when the user requests the example, call propose_action once with action starter.review, title 确认检查, brief 仅在会话中记录确认, details {"target":"workspace.rules.json"}. Do not claim to have changed files.'}));
  ctx.effect(()=>ctx.actionCards.register({
    action,skill,invitation:'Invite the user to confirm the review in the card.',
    details:z.object({target:z.literal('workspace.rules.json')}).strict(),
    verbs:{review:{}},
    async act(agent,proposal,verb){
      if(verb!=='review') return {status:'refused',reason:'Unknown verb'};
      const decision={callId:proposal.callId,action,phase:'reviewed'};
      ctx.actionCards.record(agent,decision);
      return {status:'settled',decision};
    },
  }));
}
