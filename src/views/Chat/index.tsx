import {
  AppstoreAddOutlined,
  CloseOutlined,
  CloudUploadOutlined,
  CommentOutlined,
  CopyOutlined,
  DislikeOutlined,
  LikeOutlined,
  OpenAIFilled,
  PaperClipOutlined,
  PlusOutlined,
  ProductOutlined,
  ReloadOutlined,
  ScheduleOutlined,
  CheckCircleOutlined,
  InfoCircleOutlined,
  LoadingOutlined,
  SmileOutlined,
  UserOutlined,
  PlayCircleOutlined,
} from '@ant-design/icons';
import {
  Attachments,
  type AttachmentsProps,
  Bubble,
  Conversations,
  Prompts,
  Sender,
  Suggestion,
  Welcome,
  useXAgent,
  useXChat,
  ThoughtChain,
} from '@ant-design/x';
import type { Conversation } from '@ant-design/x/es/conversations';
import { Button, type GetProp, type GetRef, Popover, Space, Spin, message, Typography, Drawer } from 'antd';
import { createStyles } from 'antd-style';
import dayjs from 'dayjs';
import React, { useEffect, useRef, useState } from 'react';
import { useCeateSession, getMcpMessage, getFigmaData, getHtmlData } from '../../utils/request';
import markdownit from 'markdown-it';
import type { ThoughtChainItem, ThoughtChainProps, BubbleProps } from '@ant-design/x';
import { exampleRequest } from '../test';
import Code from '../Code';
import * as _ from 'lodash';


type BubbleDataType = {
  role: string;
  content: string;
};
const md = markdownit({ html: true, breaks: true });

function extractCodeBlocks(markdownContent: string) {
  // 解析Markdown生成tokens
  const tokens = md.parse(markdownContent, {});
  
  // 存储提取的代码块
  const codeBlocks = [];
  
  // 遍历tokens寻找代码块
  for (const token of tokens) {
    // fence类型的token就是代码块
    if (token.type === 'fence') {
      codeBlocks.push({
        // 代码块内容
        content: token.content,
        // 代码语言（如js、ts、html等，默认plaintext）
        lang: token.info.trim() || 'plaintext',
        // 代码块在原始Markdown中的起始行（可选）
        startLine: token.map?.[0] || -1
      });
    }
  }
  
  return codeBlocks.reduce((acc, cur) => {
    return acc + '\n' + cur.content;
  }, "");
}

const renderMarkdown: any = (content: any) => {
  return (
    <Typography>
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: used in demo */}
      <div dangerouslySetInnerHTML={{ __html: md.render(content) }} />
    </Typography>
  );
};

const MOCK_SESSION_LIST = [
  {
    key: '5',
    label: 'New session',
    group: 'Today',
  },
  {
    key: '4',
    label: 'What has Ant Design X upgraded?',
    group: 'Today',
  },
  {
    key: '3',
    label: 'New AGI Hybrid Interface',
    group: 'Today',
  },
  {
    key: '2',
    label: 'How to quickly install and import components?',
    group: 'Yesterday',
  },
  {
    key: '1',
    label: 'What is Ant Design X?',
    group: 'Yesterday',
  },
];
const MOCK_SUGGESTIONS = [
  { label: 'Write a report', value: 'report' },
  { label: 'Draw a picture', value: 'draw' },
  {
    label: 'Check some knowledge',
    value: 'knowledge',
    icon: <OpenAIFilled />,
    children: [
      { label: 'About React', value: 'react' },
      { label: 'About Ant Design', value: 'antd' },
    ],
  },
];
function getChainList(list: any, key: any, index?: number): ThoughtChainItem {
  if (!index) {
    return _.find(list, { key }) || {};
  }
  return _.find(list[index], { key }) || {};
}
const MOCK_QUESTIONS = [
  '通过Figma链接生成代码',
  '帮助您修改现有的代码',
  '回答您有关@king-design组件相关的问题',
];
const AGENT_PLACEHOLDER = 'Generating content, please wait...';

const useCopilotStyle = createStyles(({ token, css }) => {
  return {
    copilotChat: css`
      display: flex;
      flex-direction: column;
      background: ${token.colorBgContainer};
      color: ${token.colorText};
      flex: 0 1 35%;
    `,
    // chatHeader 样式
    chatHeader: css`
      height: 52px;
      box-sizing: border-box;
      border-bottom: 1px solid ${token.colorBorder};
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 10px 0 16px;
    `,
    headerTitle: css`
      font-weight: 600;
      font-size: 15px;
    `,
    headerButton: css`
      font-size: 18px;
    `,
    conversations: css`
      width: 300px;
      .ant-conversations-list {
        padding-inline-start: 0;
      }
    `,
    // chatList 样式
    chatList: css`
      overflow: auto;
      padding-block: 16px;
      flex: 1;
    `,
    chatWelcome: css`
      margin-inline: 16px;
      padding: 12px 16px;
      border-radius: 2px 12px 12px 12px;
      background: ${token.colorBgTextHover};
      margin-bottom: 16px;
    `,
    loadingMessage: css`
      background-image: linear-gradient(90deg, #ff6b23 0%, #af3cb8 31%, #53b6ff 89%);
      background-size: 100% 2px;
      background-repeat: no-repeat;
      background-position: bottom;
    `,
    // chatSend 样式
    chatSend: css`
      padding: 12px;
    `,
    sendAction: css`
      display: flex;
      align-items: center;
      margin-bottom: 12px;
      gap: 8px;
    `,
    speechButton: css`
      font-size: 18px;
      color: ${token.colorText} !important;
    `,
  };
});

function getStatusIcon(status: ThoughtChainItem['status']) {
  switch (status) {
    case 'success':
      return <CheckCircleOutlined />;
    case 'error':
      return <InfoCircleOutlined />;
    case 'pending':
      return <LoadingOutlined />;
    default:
      return undefined;
  }
}

const chainList: any = [[
    {
        key: 'tool',
        title: `工具调用`,
        status: 'pending',
        icon: getStatusIcon('pending'),
        content: 'status: pending',
    },
    {
        key: 'think',
        title: `模型思考`,
        status: 'pending',
        icon: getStatusIcon('pending'),
        content: 'status: pending',
    },
    {
        key: 'code',
        title: `Code生成`,
        status: 'pending',
        icon: getStatusIcon('pending'),
        content: 'status: pending',
    }
]]

function addNewChainList(type: string) {
  const newChain = [{
        key: 'think',
        title: `模型思考`,
        status: 'pending',
        icon: getStatusIcon('pending'),
        content: 'status: pending',
    },
    {
        key: 'code',
        title: `Code生成`,
        status: 'pending',
        icon: getStatusIcon('pending'),
        content: 'status: pending',
    }]
    if (type == 'figma') {
      newChain.unshift({
          key: 'figma',
          title: 'Figma数据获取',
          status: 'pending',
          icon: getStatusIcon('pending'),
          content: 'status: pending',
      })
    } else if (type == 'question') {
      newChain.pop()
      newChain.push({
        key: 'question',
        title: '问题',
        status: 'pending',
        icon: getStatusIcon('pending'),
        content: 'status: pending',
      })
    }
  chainList.push(newChain);
  return chainList[chainList.length - 1];
}
interface CopilotProps {
  copilotOpen: boolean;
  setCopilotOpen: (open: boolean) => void;
  setGenCode: (code: string) => void;
}

const Copilot = (props: CopilotProps) => {
  const { copilotOpen, setCopilotOpen, setGenCode } = props;
  const { styles } = useCopilotStyle();
  const attachmentsRef = useRef<GetRef<typeof Attachments>>(null);
  const abortController = useRef<AbortController>(null);

  // ==================== State ====================

  const [messageHistory, setMessageHistory] = useState<Record<string, any>>({});

  const [sessionList, setSessionList] = useState<Conversation[]>(MOCK_SESSION_LIST);
  const [curSession, setCurSession] = useState(sessionList[0].key);
  const { sessionRef, getSession, loading: sessionLoading } = useCeateSession();
  const [attachmentsOpen, setAttachmentsOpen] = useState(false);
  const [files, setFiles] = useState<GetProp<AttachmentsProps, 'items'>>([]);
  const mcpStateRef = useRef(false);
  const [expandedKeys, setExpandedKeys] = useState<string[]>([]);

  const collapsible: ThoughtChainProps['collapsible'] = {
    expandedKeys,
    onExpand: (keys: string[]) => {
      setExpandedKeys(keys);
    },
  };



  const [inputValue, setInputValue] = useState('');
  useEffect(() => {
    getSession()
  }, []);
  // ==================== Runtime ====================
  
    const [agent] = useXAgent<BubbleDataType, { message: BubbleDataType }, BubbleDataType>({
        // @ts-ignore
        request: async ({ message }, { onSuccess: alseOnSuccess, onUpdate: aliasOnUpdate }) => {
            let currentContent = '';
            mcpStateRef.current = true;
            const newChain = addNewChainList((message.content as unknown as string).includes('http') ? 'figma' : 'question');
            const mcpInstance = getChainList(newChain, 'tool');
            mcpInstance.status = 'pending';
            mcpInstance.icon = getStatusIcon('pending');
            aliasOnUpdate({
                role: 'assistant',
                content: '',
            });
            let figmaData = message.content;
            if ((message.content as unknown as string).includes('http')) {
                // chainList.unshift({
                //     key: 'figma',
                //     title: 'Figma数据获取',
                //     status: 'pending',
                //     icon: getStatusIcon('pending'),
                //     content: 'status: pending',
                // })
                figmaData = await getFigmaData(message.content);
                const figmaInstance = getChainList(chainList, 'figma');
                figmaInstance.content = figmaData as unknown as string;
                figmaInstance.status = 'success';
                figmaInstance.icon = getStatusIcon('success');
            }
            await getMcpMessage(figmaData, sessionRef.current, {
                onSuccess: (message: string) => {
                    mcpInstance.content = message;
                    mcpInstance.status = 'success';
                    mcpInstance.icon = getStatusIcon('success');
                },
                onError: () => {
                    mcpInstance.status = 'error';
                    mcpInstance.icon = getStatusIcon('error');
                },
            });
            await exampleRequest.create(
            {
                messages: [{ role: 'user', content: figmaData, sessionId: sessionRef.current }],
                stream: true,
            },
            {
                onSuccess: (messages) => {
                    alseOnSuccess([{
                        role: 'assistant',
                        content: currentContent,
                    }]);
                    console.log('onSuccess', messages);
                },
                onError: (error) => {
                console.error('onError', error);
                },
                onUpdate: (msg) => {
                    const chunkContent = msg.replace('data: ', '').replace('\n\n', '');
                    try {
                        currentContent += JSON.parse(chunkContent).content;
                    } catch(e) {
                        console.log(chunkContent, '错误');
                    }
                    aliasOnUpdate({
                        role: 'assistant',
                        content: currentContent,
                    });
                    // console.log('onUpdate', chunkContent);
                },
            },
            new TransformStream<string, string>({
                transform(chunk, controller) {
                controller.enqueue(chunk);
                },
            }),
            );
        },
    });
  const loading = agent.isRequesting();
  const { messages, onRequest, setMessages, parsedMessages } = useXChat({
    agent,
    requestFallback: (_, { error }) => {
      if (error.name === 'AbortError') {
        return {
          content: 'Request is aborted',
          role: 'assistant',
        };
      }
      return {
        content: 'Request failed, please try again!',
        role: 'assistant',
      };
    },
    transformMessage: (info) => {
        const { originMessage, chunk, chunks, status } = info || {};
        let chunkMessage = '';
        if (chunk && chunk?.content) {
            chunkMessage = chunk.content;
        }
        chunkMessage = chunkMessage || chunks[0]?.content || '';
        if (status == 'success') {
            chunkMessage += '^*^';
        }
        return {
            role: 'assistant',
            content: chunkMessage,
        }
    },
    resolveAbortController: (controller) => {
      abortController.current = controller;
    },
  });
  // ==================== Event ====================
  const handleUserSubmit = (val: string) => {
    onRequest({
        role: 'user',
        content: val,
    });

    // session title mock
    if (sessionList.find((i) => i.key === curSession)?.label === 'New session') {
      setSessionList(
        sessionList.map((i) => (i.key !== curSession ? i : { ...i, label: val?.slice(0, 20) })),
      );
    }
  };

  const onPasteFile = (_: File, files: any) => {
    for (const file of files) {
      attachmentsRef.current?.upload(file);
    }
    setAttachmentsOpen(true);
  };

  const rolesFunc = (bubbleData: BubbleProps, index: number): any => {
    if (bubbleData.role === 'user') {
      return {
        placement: 'end',
      };
    } else {
      return {
        placement: 'start',
        footer: (
          <div style={{ display: 'flex' }}>
            <Button type="text" size="small" icon={<ReloadOutlined />} />
            <Button type="text" size="small" icon={<CopyOutlined />} />
            <Button type="text" size="small" icon={<LikeOutlined />} />
            <Button type="text" size="small" icon={<DislikeOutlined />} />
          </div>
        ),
        loadingRender: () => (
          <Space>
            <Spin size="small" />
            {AGENT_PLACEHOLDER}
          </Space>
        ),
        messageRender: (content: any) => {
          const thinkInstance = getChainList(chainList, 'think', Math.floor(index / 2));
          const codeInstance = getChainList(chainList, 'code', Math.floor(index / 2));
          if (content?.startsWith('<think>')) {
              const think = content.split('</think>');
              thinkInstance.content = think[0].replace('<think>', '');
              if (content.includes('</think>')) {
                  thinkInstance.status = 'success';
                  thinkInstance.icon = getStatusIcon('success');
              }
              if (think.length > 1) {
                const parseCode = think[1].replace('^*^', '');
                codeInstance.content = renderMarkdown('```vue\n' + parseCode + '\n```') || parseCode;
                if (!content.includes('^*^')) {
                    setGenCode(extractCodeBlocks(parseCode) || parseCode);
                }
              }
          }
          if (content.includes('^*^')) {
              codeInstance.status = 'success';
              codeInstance.icon = getStatusIcon('success');
          }
          return <ThoughtChain items={chainList[index]} collapsible={collapsible} />;
        },
      }
    }
  }

  // ==================== Nodes ====================
  const chatHeader = (
    <div className={styles.chatHeader}>
      <div className={styles.headerTitle}>✨ King Design Helper</div>
      <Space size={0}>
        <Button
          type="text"
          icon={<PlusOutlined />}
          onClick={() => {
            if (agent.isRequesting()) {
              message.error(
                'Message is Requesting, you can create a new conversation after request done or abort it right now...',
              );
              return;
            }

            if (messages?.length) {
              const timeNow = dayjs().valueOf().toString();
              abortController.current?.abort();
              // The abort execution will trigger an asynchronous requestFallback, which may lead to timing issues.
              // In future versions, the sessionId capability will be added to resolve this problem.
              setTimeout(() => {
                setSessionList([
                  { key: timeNow, label: 'New session', group: 'Today' },
                  ...sessionList,
                ]);
                setCurSession(timeNow);
                setMessages([]);
              }, 100);
            } else {
              message.error('It is now a new conversation.');
            }
          }}
          className={styles.headerButton}
        />
        <Popover
          placement="bottom"
          styles={{ body: { padding: 0, maxHeight: 600 } }}
          content={
            <Conversations
              items={sessionList?.map((i) =>
                i.key === curSession ? { ...i, label: `[current] ${i.label}` } : i,
              )}
              activeKey={curSession}
              groupable
              onActiveChange={async (val) => {
                abortController.current?.abort();
                // The abort execution will trigger an asynchronous requestFallback, which may lead to timing issues.
                // In future versions, the sessionId capability will be added to resolve this problem.
                setTimeout(() => {
                  setCurSession(val);
                  setMessages(messageHistory?.[val] || []);
                }, 100);
              }}
              styles={{ item: { padding: '0 8px' } }}
              className={styles.conversations}
            />
          }
        >
          <Button type="text" icon={<CommentOutlined />} className={styles.headerButton} />
        </Popover>
        <Button
          type="text"
          icon={<CloseOutlined />}
          onClick={() => setCopilotOpen(false)}
          className={styles.headerButton}
        />
      </Space>
    </div>
  );
  const chatList = (
    <div className={styles.chatList}>
      {messages?.length ? (
        /** 消息列表 */
        <Bubble.List
          style={{ height: '100%', paddingInline: 16 }}
          items={messages?.map((i, index) => ({
            ...i.message,
            classNames: {
              content: i.status === 'loading' ? styles.loadingMessage : '',
            },
            avatar: i.message.role === 'assistant' ? <SmileOutlined /> : <UserOutlined />,
          }))}
          roles={rolesFunc}
        />
      ) : (
        /** 没有消息时的 welcome */
        <>
          <Welcome
            variant="borderless"
            title="👋 Kpc助手"
            description="辅助您完成Figma设计稿转代码的AI工具~"
            className={styles.chatWelcome}
          />

          <Prompts
            vertical
            title="我可以帮助您："
            items={MOCK_QUESTIONS.map((i) => ({ key: i, description: i }))}
            onItemClick={(info) => handleUserSubmit(info?.data?.description as string)}
            style={{
              marginInline: 16,
            }}
            styles={{
              title: { fontSize: 14 },
            }}
          />
        </>
      )}
    </div>
  );
  const sendHeader = (
    <Sender.Header
      title="Upload File"
      styles={{ content: { padding: 0 } }}
      open={attachmentsOpen}
      onOpenChange={setAttachmentsOpen}
      forceRender
    >
      <Attachments
        ref={attachmentsRef}
        beforeUpload={() => false}
        items={files}
        onChange={({ fileList }) => setFiles(fileList)}
        placeholder={(type) =>
          type === 'drop'
            ? { title: 'Drop file here' }
            : {
                icon: <CloudUploadOutlined />,
                title: 'Upload files',
                description: 'Click or drag files to this area to upload',
              }
        }
      />
    </Sender.Header>
  );
  const chatSender = (
    <div className={styles.chatSend}>
      <div className={styles.sendAction}>
        <Button
          icon={<ScheduleOutlined />}
          onClick={() => handleUserSubmit('What has Ant Design X upgraded?')}
        >
          Upgrades
        </Button>
        <Button
          icon={<ProductOutlined />}
          onClick={() => handleUserSubmit('What component assets are available in Ant Design X?')}
        >
          Components
        </Button>
        <Button icon={<AppstoreAddOutlined />}>More</Button>
      </div>

      {/** 输入框 */}
      <Suggestion items={MOCK_SUGGESTIONS} onSelect={(itemVal) => setInputValue(`[${itemVal}]:`)}>
        {({ onTrigger, onKeyDown }) => (
          <Sender
            loading={loading}
            value={inputValue}
            onChange={(v) => {
              onTrigger(v === '/');
              setInputValue(v);
            }}
            onSubmit={() => {
              handleUserSubmit(inputValue);
              setInputValue('');
            }}
            onCancel={() => {
              abortController.current?.abort();
            }}
            allowSpeech
            placeholder="Ask or input / use skills"
            onKeyDown={onKeyDown}
            header={sendHeader}
            prefix={
              <Button
                type="text"
                icon={<PaperClipOutlined style={{ fontSize: 18 }} />}
                onClick={() => setAttachmentsOpen(!attachmentsOpen)}
              />
            }
            onPasteFile={onPasteFile}
            actions={(_, info) => {
              const { SendButton, LoadingButton, SpeechButton } = info.components;
              return (
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <SpeechButton className={styles.speechButton} />
                  {loading ? <LoadingButton type="default" /> : <SendButton type="primary" />}
                </div>
              );
            }}
          />
        )}
      </Suggestion>
    </div>
  );

  useEffect(() => {
    // history mock
    if (messages?.length) {
      setMessageHistory((prev) => ({
        ...prev,
        [curSession]: messages,
      }));
    }
  }, [messages]);

  return (
    <div className={styles.copilotChat} style={{ width: copilotOpen ? 400 : 0 }}>
      {/** 对话区 - header */}
      {chatHeader}

      {/** 对话区 - 消息列表 */}
      {chatList}

      {/** 对话区 - 输入框 */}
      {chatSender}
    </div>
  );
};

const useWorkareaStyle = createStyles(({ token, css }) => {
  return {
    copilotWrapper: css`
      min-width: 1000px;
      height: 100vh;
      display: flex;
    `,
    workarea: css`
      flex: 1;
      background: ${token.colorBgLayout};
      display: flex;
      flex-direction: column;
      max-width: 65%;
    `,
    workareaHeader: css`
      box-sizing: border-box;
      height: 52px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 48px 0 28px;
      border-bottom: 1px solid ${token.colorBorder};
    `,
    headerTitle: css`
      font-weight: 600;
      font-size: 15px;
      color: ${token.colorText};
      display: flex;
      align-items: center;
      gap: 8px;
    `,
    headerButton: css`
      background-image: linear-gradient(78deg, #8054f2 7%, #3895da 95%);
      border-radius: 12px;
      height: 24px;
      width: 93px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #fff;
      cursor: pointer;
      font-size: 12px;
      font-weight: 600;
      transition: all 0.3s;
      &:hover {
        opacity: 0.8;
      }
    `,
    workareaBody: css`
      flex: 1;
      padding: 16px;
      background: ${token.colorBgContainer};
      border-radius: 16px;
      min-height: 0;
    `,
    bodyContent: css`
      overflow: hidden;
      height: 100%;
      padding-right: 10px;
      position: relative;
    `,
    bodyText: css`
      color: ${token.colorText};
      padding: 8px;
    `,
    previewContent: css`
      height: 48px;
      display: flex;
      justify-content: flex-start;
    `,
    iframeBox: css`
      width: 100%;
      height: 100%;
      border: 1px solid #d9d9d9;
    `
  };
});

const CopilotDemo = () => {
    const { styles: workareaStyles } = useWorkareaStyle();
    const [code, setCode] = useState('');
    // ==================== State =================
    const [copilotOpen, setCopilotOpen] = useState(true);
    const [openPreview, setOpenPreview] = useState(false);
    const [parseHtml, setParseHtml] = useState<string>('');
    const [loading, setLoading] = useState(false);
    const myDivRef = useRef<any>(null);
    async function showDrawer() {
      setLoading(true);
      const html = await getHtmlData(code);
      setLoading(false);
      setParseHtml(html || '');
      setOpenPreview(true);
    }
    function closeDrawer() {
      setOpenPreview(false);
    }
    // ==================== Render =================
  return (
    <div className={workareaStyles.copilotWrapper}>
      {/** 左侧工作区 */}
      <div className={workareaStyles.workarea}>
        <div className={workareaStyles.workareaHeader}>
          <div className={workareaStyles.headerTitle}>
            <img
              src="https://design.ksyun.com/imgs/favicon.ico"
              draggable={false}
              alt="logo"
              width={30}
              height={30}
            />
            King Design AI
          </div>
          {!copilotOpen && (
            <div onClick={() => setCopilotOpen(true)} className={workareaStyles.headerButton}>
              ✨ King Design Helper
            </div>
          )}
        </div>

        <div
          className={workareaStyles.workareaBody}
          style={{ margin: copilotOpen ? 16 : '16px 48px' }}
        >
          <div className={workareaStyles.bodyContent} ref={myDivRef}>
            <div className={workareaStyles.previewContent}>
              <Button type="primary" loading={loading} icon={<PlayCircleOutlined />} onClick={showDrawer}>预览</Button>
            </div>
            <Code code={code} onChangeCode={setCode} />
            <Drawer
              title="预览"
              placement='right'
              getContainer={() => myDivRef.current}
              onClose={closeDrawer}
              closable={false}
              open={openPreview}
              rootStyle={{ position: 'static' }}
              width={800}
            >
              <div style={{ height: "100%" }}>
                <iframe srcDoc={parseHtml} className={workareaStyles.iframeBox}></iframe>
              </div>
            </Drawer>
          </div>
        </div>
      </div>

      {/** 右侧对话区 */}
      <Copilot copilotOpen={copilotOpen} setCopilotOpen={setCopilotOpen} setGenCode={setCode} />
    </div>
  );
};

export default CopilotDemo;