import { init, getCurrentStep, getWaitingStep } from '@adobe/aio-lib-cloudmanager'
import type {
  CloudManagerAPI, Pipeline, PipelineStep, ContentSetPath, ContentFlowInput,
  ContentFlow, PipelineExecution, IPAllowedList, HalResource, LogOutputStream,
} from '@adobe/aio-lib-cloudmanager'
import * as cloudManager from '@adobe/aio-lib-cloudmanager'

declare const stream: LogOutputStream
declare const execution: PipelineExecution
declare const api: CloudManagerAPI
const current = getCurrentStep(execution)
const waiting = getWaitingStep(execution)
const maybeAction: string | undefined = current?.action || waiting?.action
const step: PipelineStep = { name: 'deploy', options: { skipDetachingDispatchers: true } }
const path: ContentSetPath = { path: '/content/dam/image.png', excluded: ['/content/dam/private'] }
const input: ContentFlowInput = { contentSetId: '1', destEnvironmentId: '2', tier: 'author', includeACL: true }
const flow: ContentFlow = { resultDetails: { exportResult: { errorCode: 'BND-103' } }, contentFlowId: '3' }
const allowlist: IPAllowedList = { name: 'office', ipCidrSet: ['127.0.0.1/32'], id: 4 }
const legacyAllowlist: IPAllowedList = { name: 'office', ipCidrSet: [], id: '1', bindings: [{ environmentId: '5' }] }
const pipeline: Pipeline = { name: 'build', phases: [{ type: 'BUILD', steps: [step] }] }
const client: Promise<CloudManagerAPI> = init('org', 'key', 'token')
const results: Promise<HalResource<Pipeline>[]> = api.listPipelines('1', {})
const flag: Promise<boolean> = api.setEnvironmentVariables('1', '2', [{ name: 'KEY', value: 'value' }])
api.createExecution('1', '2')
api.startExecution('1', '2')
api.updatePipeline('1', '2', { branch: 'main' })
api.deleteIpAllowlist('1', 42)
api.createContentSet('1', { name: 'images', description: 'assets', paths: [path] })
api.updateContentSet('1', '2', { name: 'images', paths: [path] })
api.createContentFlow('1', '2', input)
api.getExecutionStepLog('1', '2', '3', 'build', stream)
api.getExecutionStepLog('1', '2', '3', 'build', 'build.log', stream)
api.tailExecutionStepLog('1', '2', 'build', stream)
api.tailExecutionStepLog('1', '2', 'build', undefined, stream)
api.tailLog('1', '2', 'author', 'aemerror', stream)
api.listPrograms().then(programs => programs[0]?.link('self')?.href)
// @ts-expect-error CloudManagerAPI is not a runtime export
new cloudManager.CloudManagerAPI()
// @ts-expect-error createContentSet takes an object, not serialized JSON
api.createContentSet('1', '{}')
// @ts-expect-error a stream is required
api.getExecutionStepLog('1', '2', '3', 'build', 'build.log')
// @ts-expect-error setters return booleans, not objects
const wrong: Promise<object> = api.setPipelineVariables('1', '2', [])
// @ts-expect-error an execution step name is a string
const badStep: PipelineStep = { name: 123 }
void [maybeAction, flow, allowlist, legacyAllowlist, pipeline, client, results, flag, wrong, badStep]