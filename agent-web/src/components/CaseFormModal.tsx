import { Form, Input, Modal } from 'antd'
import { useEffect } from 'react'
import type { CaseCreate, TestCase } from '../api/types'

interface Props {
  open: boolean
  editing: TestCase | null
  loading: boolean
  onCancel: () => void
  onSubmit: (values: CaseCreate) => void
}

/** 新建/编辑用例的模态框。被测页面由项目承载，用例只填名称与自然语言描述。 */
export function CaseFormModal({ open, editing, loading, onCancel, onSubmit }: Props) {
  const [form] = Form.useForm<CaseCreate>()

  useEffect(() => {
    if (open) {
      form.setFieldsValue({
        name: editing?.name ?? '',
        natural_language: editing?.natural_language ?? '',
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
      </Form>
    </Modal>
  )
}
