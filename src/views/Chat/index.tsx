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
import { Button, type GetProp, type GetRef, Popover, Space, Spin, message, Typography, Drawer, Radio } from 'antd';
import { createStyles } from 'antd-style';
import dayjs from 'dayjs';
import React, { useEffect, useRef, useState } from 'react';
import { useCeateSession, getMcpMessage, getFigmaData, getHtmlData, createNewDataset, interrupChat } from '../../utils/request';
import markdownit from 'markdown-it';
import type { ThoughtChainItem, ThoughtChainProps } from '@ant-design/x';
import type { CheckboxGroupProps } from 'antd/es/checkbox';
import { exampleRequest } from '../ModeCall';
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
function getChainList(list: ThoughtChainItem[], key: string): ThoughtChainItem {
  return _.find(list, { key }) || {};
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
      display: flex;
      justify-content: space-between;
    `,
    headerText: css`
      font-weight: 600;
      font-size: 15px;
    `,
    changeMode: css`
      width: 200px;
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

let chainList: any = [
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
]
function initChainList() {
  chainList = [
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
  ]
};
interface CopilotProps {
  copilotOpen: boolean;
  setCopilotOpen: (open: boolean) => void;
  setGenCode: (code: string) => void;
  setFigmaData: (code: string) => void;
}

const Copilot = (props: CopilotProps) => {
  const { copilotOpen, setCopilotOpen, setGenCode, setFigmaData } = props;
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
  const [useDeepThink, setUseDeepThink] = useState(true);
  const [loading, setLoading] = useState(false);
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
            const mcpInstance = getChainList(chainList, 'tool');
            mcpInstance.status = 'pending';
            mcpInstance.icon = getStatusIcon('pending');
            setLoading(true);
            aliasOnUpdate({
                role: 'assistant',
                content: '',
            });
            let figmaData = message.content;
            setFigmaData(message.content);
            if ((message.content as unknown as string).includes('http')) {
                chainList.unshift({
                    key: 'figma',
                    title: 'Figma数据获取',
                    status: 'pending',
                    icon: getStatusIcon('pending'),
                    content: 'status: pending',
                })
                figmaData = await getFigmaData(message.content);
                setFigmaData(figmaData);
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
                    setLoading(false);
                    // console.log('onSuccess', messages);
                },
                onError: (error) => {
                  console.error('onError', error);
                  setLoading(false);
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
                onStream: (controller) => {
                    abortController.current = controller;
                }
            },
            new TransformStream<string, string>({
                transform(chunk, controller) {
                controller.enqueue(chunk);
                },
            }),
            );
        },
    });
  // const loading = agent.isRequesting();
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
      // abortController.current = controller;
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

            interrupChat(sessionRef.current);
            setMessages([]);
            initChainList();
            getSession();
            setLoading(false);
            chainList.forEach((i: any) => {
              i.status = 'pending';
              i.icon = getStatusIcon('pending');
            })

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
          items={messages?.map((i) => ({
            ...i.message,
            classNames: {
              content: i.status === 'loading' ? styles.loadingMessage : '',
            },
            avatar: i.message.role === 'assistant' ? <SmileOutlined /> : <UserOutlined />,
          }))}
          roles={{
            assistant: {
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
                const thinkInstance = getChainList(chainList, 'think');
                const codeInstance = getChainList(chainList, 'code');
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
                return <ThoughtChain items={chainList} collapsible={collapsible} />;
              },
            },
            user: { placement: 'end' },
          }}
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
          onClick={() => setUseDeepThink(true)}
        >
          Component
        </Button>
        <Button
          icon={<ProductOutlined />}
          onClick={() => handleUserSubmit('What component assets are available in Ant Design X?')}
        >
          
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
              interrupChat(sessionRef.current);
              setLoading(false);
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
      padding: 0 16px 0 28px;
      border-bottom: 1px solid ${token.colorBorder};
    `,
    headerTitle: css`
      font-weight: 600;
      font-size: 15px;
      color: ${token.colorText};
      display: flex;
      align-items: center;
      gap: 8px;
      justify-content: space-between;
      width: 100%;
    `,
    headerText: css`
      font-weight: 600;
      font-size: 15px;
      display: flex;
      align-items: center;
      gap: 8px;
      color: ${token.colorText};
    `,
    changeMode: css`
      width: 200px;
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
      justify-content: space-between;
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
    const [figmaData, setFigmaData] = useState('');
    const [dataType, setDataType] = useState('');
    // ==================== State =================
    const [copilotOpen, setCopilotOpen] = useState(true);
    const [openPreview, setOpenPreview] = useState(false);
    const [parseHtml, setParseHtml] = useState<string>('');
    const [loading, setLoading] = useState(false);
    const [pushDataLoading, setPushDataLoading] = useState(false);
    const myDivRef = useRef<any>(null);
    const [messageApi, contextHolder] = message.useMessage();
    const [workMode, setWorkMode] = useState('normal');
    const options: CheckboxGroupProps<string>['options'] = [
      {
        label: '正常',
        value: 'normal',
      },
      {
        label: '已有数据',
        value: 'rewrite',
      },
    ] 


    async function showDrawer() {
      setLoading(true);
      const res: any = await getHtmlData(code);
      setLoading(false);
      console.log(res)
      if (!res.status) {
        messageApi.open({
          type: 'error',
          content: res.message,
        });
        return;
      }

      setParseHtml(res.message || '');
      setOpenPreview(true);
    }
    function closeDrawer() {
      setOpenPreview(false);
    }

    async function createDataset() {
      setPushDataLoading(true);
      const res: any = await createNewDataset(figmaData, code);
      setPushDataLoading(false);
      if (!res.status) {
        messageApi.open({
          type: 'error',
          content: res.message,
        });
        return;
      }
      messageApi.open({
        type: 'success',
        content: res.message,
      });
    }
    async function changeExistCode() {

    }
    // ==================== Render =================
  return (
    <div className={workareaStyles.copilotWrapper}>
      {/** 左侧工作区 */}
      <div className={workareaStyles.workarea}>
        <div className={workareaStyles.workareaHeader}>
          <div className={workareaStyles.headerTitle}>
            <div className={workareaStyles.headerText}>
              {contextHolder}
              <img
                src="https://design.ksyun.com/imgs/favicon.ico"
                draggable={false}
                alt="logo"
                width={30}
                height={30}
              />
              King Design AI
            </div>
            <div className={workareaStyles.changeMode}>
              <Radio.Group
                block
                options={options}
                defaultValue="normal"
                optionType="button"
                buttonStyle="solid"
                value={workMode}
                onChange={(e) => {
                  setWorkMode(e.target.value);
                }}
              />
            </div>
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
              <div>
                <Button type="primary" loading={loading} icon={<PlayCircleOutlined />} onClick={showDrawer}>预览</Button>
                {workMode == 'rewrite' && <Button onClick={changeExistCode} style={{ marginLeft: 16 }}>转化</Button>}
              </div>
              <Button color="cyan" loading={pushDataLoading} icon={<CloudUploadOutlined />} onClick={createDataset}>保存数据集</Button>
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
      <Copilot copilotOpen={copilotOpen} setCopilotOpen={setCopilotOpen} setGenCode={setCode} setFigmaData={setFigmaData} />
    </div>
  );
};

export default CopilotDemo;