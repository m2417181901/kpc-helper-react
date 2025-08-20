import React, { useState, useRef, useEffect } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { html } from '@codemirror/lang-html';

interface CodeType {
    code: string;
    onChangeCode: (code: string) => void;
}

const Code = (props: CodeType) => {
    const { code, onChangeCode } = props;
    function onChange(value: string) {
        onChangeCode(value);
        console.log(value)
    }
    return <CodeMirror style={{ height: 'calc(100% - 60px)', overflow: 'auto' }} value={code} height='100%' theme="dark" extensions={[html({ autoCloseTags: true })]} onChange={onChange} />;

}
export default Code;