// Local pipe for the authorized Python host. Never mounted as an HTTP endpoint.
import {readFileSync} from 'node:fs';
import {converse} from '../../src/server/v4/conversation.js';
const {query,history,edges}=JSON.parse(readFileSync(0,'utf8'));
process.stdout.write(JSON.stringify(converse(query,history,edges)));
