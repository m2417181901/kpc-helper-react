import { useState, useEffect, useMemo, useRef } from 'react';

export const baseURL = 'http://120.92.212.225:8000';
export const datasetURL = 'http://120.92.212.225:3666';
export function useSelfAgent() {

}

export function useCeateSession() {
    const [ session, setSession ] = useState<string>('');
    const [ loading, setLoading ] = useState(false);
    const sessionRef = useRef<string>('');
    async function getSession() {
        try {
            setLoading(true);
            const response = await fetch(`${baseURL}/create_session`, {
                method: 'POST',
                headers: {
                'Content-Type': 'application/json',
                },
            });
            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.error || '创建会话失败');
            }
            console.log(data)
            setSession(data.session_id);
            sessionRef.current = data.session_id;
            setLoading(false);
        } catch (error) {
            setLoading(false);
            console.error('创建会话失败:', error);
            throw error; // 抛给调用方处理
        }
    }
    // useEffect(() => {
    //     getSession();
    // }, []);
    return { sessionRef, getSession, loading };
}
 /**
   * 发送消息并处理流式响应
   * @param {string} userInput 用户输入内容
   * @param {Object} callbacks 回调函数集合
   * @param {Function} callbacks.onChunk 每收到一个数据块时的回调 (content: string) => void
   * @param {Function} callbacks.onComplete 流式传输完成时的回调 (fullContent: string) => void
   * @param {Function} callbacks.onError 发生错误时的回调 (error: Error) => void
   */
export async function sendStreamMessage(userInput: any, sessionId: any, { onChunk, onComplete, onError, onCancel }: any) {
    if (!userInput || !sessionId) {
      return;
    }
    const abortController = new AbortController();
    let fullContent = '';

    try {
      // 构建请求体数据
      const formData = new FormData();
      formData.append('session_id', sessionId);
      formData.append('user_input', userInput);

      const response = await fetch(
        `${baseURL}/chat/stream`,
        {
          method: 'POST',
          signal: abortController.signal,
          headers: {
            'Accept': 'text/event-stream',
            // 注意：使用FormData时不需要设置Content-Type，浏览器会自动处理
          },
          body: formData // 将参数放在请求体中
        }
      );
      
      if (onCancel) {
        onCancel(() => {
          abortController.abort();
        })
      }
      
      if (!response.ok) {
        throw new Error('流式请求失败，状态码: ' + response.status);
      }

      if (!response.body) {
        throw new Error('响应不支持流式传输');
      }

      // 读取流式响应（这部分保持不变）
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        
        // 解码当前块并添加到缓冲区
        buffer += decoder.decode(value, { stream: true });
        
        // 按SSE规范处理消息（以空行分隔）
        let messageIndex = buffer.indexOf('\n\n');
        while (messageIndex !== -1) {
          const message = buffer.substring(0, messageIndex);
          buffer = buffer.substring(messageIndex + 2); // 移除已处理的消息和分隔符
          
          // 解析消息中的data字段
          const dataLines = message.split('\n').filter(line => line.startsWith('data: '));
          const data = dataLines.map(line => line.replace('data: ', '')).join('');
          
          if (data && onChunk) {
            // 处理转义字符
            const decodedData = data
              .replace(/\\n/g, '\n') // 处理换行符
              .replace(/\\"/g, '"')  // 处理双引号
              .replace(/\\\\/g, '\\'); // 处理反斜杠
            
            fullContent += decodedData;
            // await new Promise(resolve => setTimeout(resolve, 2000));
            onChunk(decodedData, fullContent);
          }
          
          messageIndex = buffer.indexOf('\n\n');
        }
      }
      // 处理缓冲区中剩余的内容
      if (buffer) {
        const dataLines = buffer.split('\n').filter(line => line.startsWith('data: '));
        const data = dataLines.map(line => line.replace('data: ', '')).join('');
        
        if (data && onChunk) {
          // 处理转义字符
          const decodedData = data
            .replace(/\\n/g, '\n') // 处理换行符
            .replace(/\\"/g, '"')  // 处理双引号
            .replace(/\\\\/g, '\\'); // 处理反斜杠
            
          fullContent += decodedData;
          // console.log(fullContent)
          onChunk(decodedData, fullContent);
        }
      }

      // 完成回调
      if (onComplete) {
        onComplete(fullContent);
      }

    } catch (error : any) {
      if (error.name !== 'AbortError') { // 忽略主动取消的错误
        console.error('流式请求错误:', error);
        if (onError) {
          onError(error);
        }
      }
    } finally {
    }
}

export async function getMcpMessage(userInput: any, sessionId: any, { onSuccess, onError, onCancel }: any) {
    if (!userInput || !sessionId) {
      return;
    }
    const abortController = new AbortController();
    try {
      // 构建请求体数据
      const formData = new FormData();
      formData.append('session_id', sessionId);
      formData.append('user_input', userInput);

      const response = await fetch(
        `${baseURL}/chat/mcp_service`,
        {
          method: 'POST',
          signal: abortController.signal,
          body: formData
        }
      );
      
      if (onCancel) {
        onCancel(() => {
          abortController.abort();
        })
      }
      console.log(response);
      if (response.ok) {
        const data = await response.json();
        if (onSuccess) {
          onSuccess(data.message.response || '');
        }
        return;
      }
      onSuccess('error')
      if (!response.ok) {
        throw new Error('请求失败，状态码: ' + response.status);
      }
    } catch (error : any) {
      if (error.name !== 'AbortError') { // 忽略主动取消的错误
        console.error('请求错误:', error);
        if (onError) {
          onError(error);
        }
      }
    }
}

export async function getFigmaData(userInput: any) {
    if (!userInput) {
      return;
    }
    const abortController = new AbortController();
    try {
      // 构建请求体数据
      const formData = new FormData();
      formData.append('figma_url', userInput);

      const response = await fetch(
        `${baseURL}/chat/get_figma_data`,
        {
          method: 'POST',
          signal: abortController.signal,
          body: formData
        }
      );
      console.log(response);
      if (response.ok) {
        const data = await response.json();
        return data.content;
      }
      return '';
    } catch (error : any) {
      return '';
    }
}

export async function getHtmlData(code: string) {
  if (!code) {
    return;
  }
  const response = await fetch(
    `${datasetURL}/api/compile-via-vite`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        userSfcCode: code,
        path: 'input/demoUse',
        absolute: true,
      })
    }
  )
  console.log()
  if (response.ok) {
    return {
      status: true,
      message: await response.text(),
    };
  } else {
    return {
      status: false,
      message: await response.json().then((res) => res.message),
    };
  }
  return '';
}

export async function createNewDataset(figmaData: string, genCode: string) {
  if (!figmaData || !genCode) {
    return;
  }
  const response = await fetch(
    `${datasetURL}/api/add-new-dataset`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        figmaData,
        genCode,
      })
    }
  )
  if (response.ok) {
    return {
      status: true,
      message: '创建成功',
    };
  } else {
    return {
      status: false,
      message: await response.json().then((res) => res.message),
    };
  }
  return '';
}

export async function interrupChat(sessionId: string) {
  if (!sessionId) {
    return;
  }
  const formData = new FormData();
  formData.append('session_id', sessionId);
  console.log(formData, sessionId)
  const response = await fetch(
    `${baseURL}/chat/interrupt`,
    {
      method: 'POST',
      body: formData
    }
  )
  if (response.ok) {
    return {
      status: true,
      message: '中断成功',
    };
  } else {
    return {
      status: false,
      message: await response.json().then((res) => res.message),
    };
  }
}