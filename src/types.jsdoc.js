/*
Copyright 2020 Adobe. All rights reserved.
This file is licensed to you under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License. You may obtain a copy
of the License at http://www.apache.org/licenses/LICENSE-2.0
Unless required by applicable law or agreed to in writing, software distributed under
the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR REPRESENTATIONS
OF ANY KIND, either express or implied. See the License for the specific language
governing permissions and limitations under the License.
*/

/**
 * Options to the listPipeline function
 *
 * @typedef {object} ListPipelineOptions
 * @property {boolean} [busy] - if true, only busy pipelines will be returned
 */

/**
 * @typedef {object} DownloadedLog
 * @property {string} path - the path where the log was stored
 * @property {string} url - the url of the log that was downloaded
 * @property {number} index - the index of the log download
 * @property {string} [service] - the service name
 * @property {string} [name] - the log name
 * @property {string} [date] - the log date
 */

/**
 * @typedef {object} PipelineUpdate
 * @property {string} [branch] - the new branch
 * @property {string} [repositoryId] - the new repository id
 * @property {string} [devEnvironmentId] - the new dev environment id
 * @property {string} [stageEnvironmentId] - the new stage environment id
 * @property {string} [prodEnvironmentId] - the new prod environment id
 */
