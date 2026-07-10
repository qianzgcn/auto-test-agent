import { Form, Input, Modal } from 'antd'
import { useEffect } from 'react'
import type { Project, ProjectCreate } from '../api/types'

const DEFAULT_BASE_URL = 'https://demo.playwright.dev/todomvc/#/'

interface Props {
  open: boolean
  editing: Project | null
  loading: boolean
  onCancel: () => void
  onSubmit: (values: ProjectCreate) => void
}

/** 新建/编辑项目：项目名 + 被测页面地址（该项目公共配置）。 */
export function ProjectModal({ open, editing, loading, onCancel, onSubmit }: Props) {
  const [form] = Form.useForm<ProjectCreate>()

  useEffect(() => {
    if (open) {
      form.setFieldsValue({
        name: editing?.name ?? '',
        base_url: editing?.base_url ?? DEFAULT_BASE_URL,
      })
    }
  }, [open, editing, form])

  return (
    <Modal
      title={editing ? '编辑项目' : '新建项目'}
      open={open}
      onCancel={onCancel}
      confirmLoading={loading}
      onOk={() => form.validateFields().then(onSubmit)}
      destroyOnClose
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="name"
          label="项目名"
          rules={[{ required: true, message: '请输入项目名' }]}
        >
          <Input placeholder="如：TodoMVC 演示" maxLength={200} />
        </Form.Item>
        <Form.Item
          name="base_url"
          label="被测页面地址（baseUrl）"
          tooltip="该项目下所有用例都对这一个页面跑测试"
          rules={[{ required: true, message: '请输入页面地址' }]}
        >
          <Input placeholder={DEFAULT_BASE_URL} />
        </Form.Item>
      </Form>
    </Modal>
  )
}
