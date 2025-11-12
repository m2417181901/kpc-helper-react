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

async function kpcModelFetch(url: any, input: any) {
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

async function companyModelFetch(url: any, input: any) {
  return kpcModelFetch(url, input);
}

export const exampleRequest = XRequest({
  baseURL: BASE_URL + PATH,
  model: MODEL,
  fetch: kpcModelFetch,
});

