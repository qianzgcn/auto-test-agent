import { Form, Input, Modal, Select, Switch } from 'antd'
import { useEffect } from 'react'
import type { CaseCreate, CaseUpdate, Group, TestCase } from '../api/types'

interface Props {
  open: boolean
  editing: TestCase | null
  loading: boolean
  groups: Group[]
  onCancel: () => void
  onSubmit: (values: CaseCreate | CaseUpdate) => void
}

/** 新建/编辑用例。被测页面由项目承载；这里选分组 + 控制需生成脚本。 */
export function CaseFormModal({ open, editing, loading, groups, onCancel, onSubmit }: Props) {
  const [form] = Form.useForm<CaseCreate & { need_generate?: boolean }>()

  useEffect(() => {
    if (open) {
      form.setFieldsValue({
        name: editing?.name ?? '',
        natural_language: editing?.natural_language ?? '',
        group_id: editing?.group_id ?? undefined,
        need_generate: editing?.need_generate ?? true,
      })
    }
  }, [open, editing, form])

  return (
    <Modal
      title={editing ? '编辑用例' : '新建用例'}
      open={open}
      onCancel={onCancel}
      confirmLoading={loading}
      onOk={() => form.validateFields().then((v) => onSubmit(v))}
      destroyOnClose
      width={520}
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
        <Form.Item name="group_id" label="分组">
          <Select
            allowClear
            placeholder="不分组"
            options={groups.map((g) => ({ value: g.id, label: g.name }))}
          />
        </Form.Item>
        <Form.Item
          name="need_generate"
          label="需生成脚本"
          valuePropName="checked"
          tooltip="开=每次运行走 AI 生成；关=用已保存的脚本（脚本非空时才可关）"
        >
          <Switch checkedChildren="是" unCheckedChildren="否" />
        </Form.Item>
      </Form>
    </Modal>
  )
}
