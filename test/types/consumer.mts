import { init, getCurrentStep } from '@adobe/aio-lib-cloudmanager'
import type { CloudManagerAPI, PipelineExecution, ContentFlowInput } from '@adobe/aio-lib-cloudmanager'

const client: Promise<CloudManagerAPI> = init('org', 'key', 'token')
const execution: PipelineExecution = { _embedded: { stepStates: [{ status: 'WAITING' }] } }
const input: ContentFlowInput = { contentSetId: '1' }
void [client, input, getCurrentStep(execution)]