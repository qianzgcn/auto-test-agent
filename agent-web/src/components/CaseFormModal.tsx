import { Form, Input, Modal } from 'antd'
import { useEffect } from 'react'
import type { CaseCreate, TestCase } from '../api/types'

const DEFAULT_URL = 'https://demo.playwright.dev/todomvc'

interface Props {
  open: boolean
  editing: TestCase | null
  loading: boolean
  onCancel: () => void
  onSubmit: (values: CaseCreate) => void
}

/** 新建/编辑用例的模态框。新建时预填默认 URL。 */
export function CaseFormModal({ open, editing, loading, onCancel, onSubmit }: Props) {
  const [form] = Form.useForm<CaseCreate>()

  // 每次打开时回填：编辑态用现有值，新建态预填默认 URL
  useEffect(() => {
    if (open) {
      form.setFieldsValue({
        name: editing?.name ?? '',
        natural_language: editing?.natural_language ?? '',
        target_url: editing?.target_url ?? DEFAULT_URL,
      })
    }
  }, [open, editing, form])

  return (
    <Modal
      title={editing ? '编辑用例' : '新建用例'}
      open={open}
      onCancel={onCancel}
      confirmLoading={loading}
      onOk={() => form.validateFields().then(onSubmit)}
      destroyOnClose
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="name"
          label="用例名"
          rules={[{ required: true, message: '请输入用例名' }]}
        >
          <Input placeholder="如：添加待办并勾选" maxLength={200} />
        </Form.Item>
        <Form.Item
          name="natural_language"
          label="自然语言描述"
          rules={[{ required: true, message: '请输入用例描述' }]}
        >
          <Input.TextArea
            rows={4}
            placeholder="如：在 todomvc 添加 3 条待办(Buy milk, Read book, Write code), 然后勾选第一条"
          />
        </Form.Item>
        <Form.Item name="target_url" label="目标页面 URL" tooltip="留空默认用 todomvc 演示站">
          <Input placeholder={DEFAULT_URL} />
        </Form.Item>
      </Form>
    </Modal>
  )
}
