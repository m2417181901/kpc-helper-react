import { ThoughtChain, XRequest } from '@ant-design/x';
import { Button, Splitter } from 'antd';
import React from 'react';

import { TagsOutlined } from '@ant-design/icons';
import type { ThoughtChainItem } from '@ant-design/x';
import { baseURL } from '@/utils/request';
const BASE_URL = baseURL;
const PATH = '/chat';
const MODEL = 'none';

const ND_JSON_SEPARATOR = '\n';

async function mockFetch(url: any, input: any) {
    console.log('mockFetch', url, input);
    const { content, sessionId } = JSON.parse(input.body).messages[0];

    const formData = new FormData();
      formData.append('session_id', sessionId);
      formData.append('user_input', content);

      const response = await fetch(
        `${BASE_URL}/chat/stream`,
        {
          method: 'POST',
        //   signal: abortController.signal,
          headers: {
            'Accept': 'text/event-stream',
            // 注意：使用FormData时不需要设置Content-Type，浏览器会自动处理
          },
          body: formData // 将参数放在请求体中
        }
      );
  return response;
}

export const exampleRequest = XRequest({
  baseURL: BASE_URL + PATH,
  model: MODEL,
  fetch: mockFetch,
});

const App = () => {
  const [status, setStatus] = React.useState<ThoughtChainItem['status']>();
  const [lines, setLines] = React.useState<string[]>([]);

  async function request() {
    setStatus('pending');

    await exampleRequest.create(
      {
        messages: [{ role: 'user', content: 'hello, who are u?' }],
        stream: true,
      },
      {
        onSuccess: (messages) => {
          setStatus('success');
          console.log('onSuccess', messages);
        },
        onError: (error) => {
          setStatus('error');
          console.error('onError', error);
        },
        onUpdate: (msg) => {
          setLines((pre) => [...pre, msg]);
          console.log('onUpdate', msg);
        },
      },
      new TransformStream<string, string>({
        transform(chunk, controller) {
          controller.enqueue(chunk);
        },
      }),
    );
  }

  return (
    <Splitter>
      <Splitter.Panel>
        <Button type="primary" disabled={status === 'pending'} onClick={request}>
          Request - {BASE_URL}
          {PATH}
        </Button>
      </Splitter.Panel>
      <Splitter.Panel style={{ marginLeft: 16 }}>
        <ThoughtChain
          items={[
            {
              title: 'Mock Custom Protocol - Log',
              status: status,
              icon: <TagsOutlined />,
              content: (
                <pre style={{ overflow: 'scroll' }}>
                  <code>{lines.join(ND_JSON_SEPARATOR)}</code>
                </pre>
              ),
            },
          ]}
        />
      </Splitter.Panel>
    </Splitter>
  );
};

export default App;