export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          created_at: string
          id: string
          module_key: string | null
          new_value: Json | null
          old_value: Json | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: string
          module_key?: string | null
          new_value?: Json | null
          old_value?: Json | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          module_key?: string | null
          new_value?: Json | null
          old_value?: Json | null
          user_id?: string | null
        }
        Relationships: []
      }
      backup_drive_pastas: {
        Row: {
          caminho: string
          created_at: string
          drive_id: string
        }
        ComputedFields: never
        Insert: {
          caminho: string
          created_at?: string
          drive_id: string
        }
        Update: {
          caminho?: string
          created_at?: string
          drive_id?: string
        }
        Relationships: []
      }
      backup_registros: {
        Row: {
          arquivos: number | null
          automatico: boolean
          concluido_em: string | null
          created_at: string
          data_backup: string
          disparo: string | null
          drive_arquivo_id: string | null
          drive_pasta_url: string | null
          drive_removido_em: string | null
          erro: string | null
          escopo: string | null
          id: string
          iniciado_em: string | null
          linhas: number | null
          local_armazenamento: string
          observacao: string | null
          responsavel_id: string | null
          status: string
          tabelas: number | null
          tamanho_bytes: number | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          arquivos?: number | null
          automatico?: boolean
          concluido_em?: string | null
          created_at?: string
          data_backup: string
          disparo?: string | null
          drive_arquivo_id?: string | null
          drive_pasta_url?: string | null
          drive_removido_em?: string | null
          erro?: string | null
          escopo?: string | null
          id?: string
          iniciado_em?: string | null
          linhas?: number | null
          local_armazenamento: string
          observacao?: string | null
          responsavel_id?: string | null
          status?: string
          tabelas?: number | null
          tamanho_bytes?: number | null
          tipo: string
        }
        Update: {
          arquivos?: number | null
          automatico?: boolean
          concluido_em?: string | null
          created_at?: string
          data_backup?: string
          disparo?: string | null
          drive_arquivo_id?: string | null
          drive_pasta_url?: string | null
          drive_removido_em?: string | null
          erro?: string | null
          escopo?: string | null
          id?: string
          iniciado_em?: string | null
          linhas?: number | null
          local_armazenamento?: string
          observacao?: string | null
          responsavel_id?: string | null
          status?: string
          tabelas?: number | null
          tamanho_bytes?: number | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "backup_registros_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      backup_storage_arquivos: {
        Row: {
          bucket: string
          caminho: string
          copiado_em: string | null
          drive_arquivo_id: string | null
          erro: string | null
          tamanho: number | null
          tentativas: number
          updated_at: string
          versao: string | null
        }
        ComputedFields: never
        Insert: {
          bucket: string
          caminho: string
          copiado_em?: string | null
          drive_arquivo_id?: string | null
          erro?: string | null
          tamanho?: number | null
          tentativas?: number
          updated_at?: string
          versao?: string | null
        }
        Update: {
          bucket?: string
          caminho?: string
          copiado_em?: string | null
          drive_arquivo_id?: string | null
          erro?: string | null
          tamanho?: number | null
          tentativas?: number
          updated_at?: string
          versao?: string | null
        }
        Relationships: []
      }
      caixa_estornos: {
        Row: {
          cancelado_em: string | null
          cancelado_por: string | null
          created_at: string
          data_estorno: string
          forma_estorno: string | null
          id: string
          lancamento_id: string
          motivo: string
          motivo_cancelamento: string | null
          motivo_codigo: string
          observacao: string | null
          registro_id: string | null
          responsavel_id: string
          status: string
          updated_at: string
          updated_by: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          cancelado_em?: string | null
          cancelado_por?: string | null
          created_at?: string
          data_estorno?: string
          forma_estorno?: string | null
          id?: string
          lancamento_id: string
          motivo: string
          motivo_cancelamento?: string | null
          motivo_codigo?: string
          observacao?: string | null
          registro_id?: string | null
          responsavel_id: string
          status?: string
          updated_at?: string
          updated_by?: string | null
          valor: number
        }
        Update: {
          cancelado_em?: string | null
          cancelado_por?: string | null
          created_at?: string
          data_estorno?: string
          forma_estorno?: string | null
          id?: string
          lancamento_id?: string
          motivo?: string
          motivo_cancelamento?: string | null
          motivo_codigo?: string
          observacao?: string | null
          registro_id?: string | null
          responsavel_id?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "caixa_estornos_cancelado_por_fkey"
            columns: ["cancelado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "caixa_estornos_lancamento_id_fkey"
            columns: ["lancamento_id"]
            isOneToOne: false
            referencedRelation: "caixa_lancamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "caixa_estornos_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "caixa_estornos_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      caixa_fechamentos: {
        Row: {
          data_referencia: string
          diferenca: number | null
          dinheiro_esperado: number
          dinheiro_informado: number
          entradas_dinheiro: number
          estornos_dinheiro: number
          estornos_total: number
          faturamento_total: number
          fechado_em: string
          id: string
          motivo_diferenca: string | null
          motivo_reabertura: string | null
          observacao: string | null
          reaberto_em: string | null
          reaberto_por: string | null
          receita_liquida: number
          responsavel_id: string
          resumo_pagamentos: NonNullable<Json>
          saldo_inicial: number
          sangrias: number
          status: Database["public"]["Enums"]["caixa_fechamento_status"]
          suprimentos: number
          taxas_total: number
        }
        ComputedFields: never
        Insert: {
          data_referencia: string
          diferenca?: never
          dinheiro_esperado?: number
          dinheiro_informado?: number
          entradas_dinheiro?: number
          estornos_dinheiro?: number
          estornos_total?: number
          faturamento_total?: number
          fechado_em?: string
          id?: string
          motivo_diferenca?: string | null
          motivo_reabertura?: string | null
          observacao?: string | null
          reaberto_em?: string | null
          reaberto_por?: string | null
          receita_liquida?: number
          responsavel_id: string
          resumo_pagamentos?: NonNullable<Json>
          saldo_inicial?: number
          sangrias?: number
          status?: Database["public"]["Enums"]["caixa_fechamento_status"]
          suprimentos?: number
          taxas_total?: number
        }
        Update: {
          data_referencia?: string
          diferenca?: never
          dinheiro_esperado?: number
          dinheiro_informado?: number
          entradas_dinheiro?: number
          estornos_dinheiro?: number
          estornos_total?: number
          faturamento_total?: number
          fechado_em?: string
          id?: string
          motivo_diferenca?: string | null
          motivo_reabertura?: string | null
          observacao?: string | null
          reaberto_em?: string | null
          reaberto_por?: string | null
          receita_liquida?: number
          responsavel_id?: string
          resumo_pagamentos?: NonNullable<Json>
          saldo_inicial?: number
          sangrias?: number
          status?: Database["public"]["Enums"]["caixa_fechamento_status"]
          suprimentos?: number
          taxas_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "caixa_fechamentos_reaberto_por_fkey"
            columns: ["reaberto_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "caixa_fechamentos_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      caixa_lancamentos: {
        Row: {
          alerta_duplicidade: boolean
          cancelado_em: string | null
          cancelado_por: string | null
          cliente: string | null
          condicao_recebimento: string
          created_at: string
          created_by: string | null
          custo_mercadoria: number | null
          data_lancamento: string
          desconto: number
          desconto_autorizacao_id: string | null
          descricao: string | null
          estoque_item_id: string | null
          grupo_classificado_em: string | null
          grupo_classificado_por: string | null
          grupo_receita: Database["public"]["Enums"]["grupo_receita"] | null
          id: string
          liquida_conta_receber_id: string | null
          motivo_cancelamento: string | null
          observacao: string | null
          os: string | null
          receita_liquida: number
          responsavel_id: string
          status: Database["public"]["Enums"]["caixa_lancamento_status"]
          taxas_total: number
          tecnico_id: string | null
          tipo_receita_id: string
          updated_at: string
          updated_by: string | null
          valor_bruto: number
          valor_final: number | null
          venda_id: string | null
        }
        ComputedFields: never
        Insert: {
          alerta_duplicidade?: boolean
          cancelado_em?: string | null
          cancelado_por?: string | null
          cliente?: string | null
          condicao_recebimento?: string
          created_at?: string
          created_by?: string | null
          custo_mercadoria?: number | null
          data_lancamento?: string
          desconto?: number
          desconto_autorizacao_id?: string | null
          descricao?: string | null
          estoque_item_id?: string | null
          grupo_classificado_em?: string | null
          grupo_classificado_por?: string | null
          grupo_receita?: Database["public"]["Enums"]["grupo_receita"] | null
          id?: string
          liquida_conta_receber_id?: string | null
          motivo_cancelamento?: string | null
          observacao?: string | null
          os?: string | null
          receita_liquida?: number
          responsavel_id: string
          status?: Database["public"]["Enums"]["caixa_lancamento_status"]
          taxas_total?: number
          tecnico_id?: string | null
          tipo_receita_id: string
          updated_at?: string
          updated_by?: string | null
          valor_bruto: number
          valor_final?: never
          venda_id?: string | null
        }
        Update: {
          alerta_duplicidade?: boolean
          cancelado_em?: string | null
          cancelado_por?: string | null
          cliente?: string | null
          condicao_recebimento?: string
          created_at?: string
          created_by?: string | null
          custo_mercadoria?: number | null
          data_lancamento?: string
          desconto?: number
          desconto_autorizacao_id?: string | null
          descricao?: string | null
          estoque_item_id?: string | null
          grupo_classificado_em?: string | null
          grupo_classificado_por?: string | null
          grupo_receita?: Database["public"]["Enums"]["grupo_receita"] | null
          id?: string
          liquida_conta_receber_id?: string | null
          motivo_cancelamento?: string | null
          observacao?: string | null
          os?: string | null
          receita_liquida?: number
          responsavel_id?: string
          status?: Database["public"]["Enums"]["caixa_lancamento_status"]
          taxas_total?: number
          tecnico_id?: string | null
          tipo_receita_id?: string
          updated_at?: string
          updated_by?: string | null
          valor_bruto?: number
          valor_final?: never
          venda_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "caixa_lancamentos_cancelado_por_fkey"
            columns: ["cancelado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "caixa_lancamentos_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "caixa_lancamentos_desconto_autorizacao_id_fkey"
            columns: ["desconto_autorizacao_id"]
            isOneToOne: false
            referencedRelation: "descontos_autorizacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "caixa_lancamentos_estoque_item_id_fkey"
            columns: ["estoque_item_id"]
            isOneToOne: false
            referencedRelation: "estoque_itens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "caixa_lancamentos_liquida_conta_receber_id_fkey"
            columns: ["liquida_conta_receber_id"]
            isOneToOne: false
            referencedRelation: "contas_receber"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "caixa_lancamentos_liquida_conta_receber_id_fkey"
            columns: ["liquida_conta_receber_id"]
            isOneToOne: false
            referencedRelation: "contas_receber_saldos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "caixa_lancamentos_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "caixa_lancamentos_tecnico_id_fkey"
            columns: ["tecnico_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "caixa_lancamentos_tipo_receita_id_fkey"
            columns: ["tipo_receita_id"]
            isOneToOne: false
            referencedRelation: "tipos_receita"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "caixa_lancamentos_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      caixa_movimentos: {
        Row: {
          created_at: string
          data_movimento: string
          id: string
          motivo: string
          observacao: string | null
          ocorrido_em: string
          responsavel_id: string
          tipo: Database["public"]["Enums"]["caixa_movimento_tipo"]
          valor: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_movimento: string
          id?: string
          motivo: string
          observacao?: string | null
          ocorrido_em?: string
          responsavel_id: string
          tipo: Database["public"]["Enums"]["caixa_movimento_tipo"]
          valor: number
        }
        Update: {
          created_at?: string
          data_movimento?: string
          id?: string
          motivo?: string
          observacao?: string | null
          ocorrido_em?: string
          responsavel_id?: string
          tipo?: Database["public"]["Enums"]["caixa_movimento_tipo"]
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "caixa_movimentos_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      caixa_pagamentos: {
        Row: {
          adquirente: string | null
          canal: string | null
          created_at: string
          forma_pagamento_id: string
          id: string
          lancamento_id: string
          meio_pagamento: string | null
          modalidade: string | null
          parcelas: number
          responsavel_taxa: string | null
          taxa_cliente_percentual: number
          taxa_cliente_valor: number
          taxa_definida_em: string | null
          taxa_definida_por: string | null
          taxa_motivo: string | null
          taxa_origem: string
          taxa_percentual: number
          taxa_regra_id: string | null
          taxa_valor: number
          taxa_vigencia_inicio: string | null
          valor: number
          valor_liquido: number | null
          venda_pagamento_ordem: number | null
        }
        ComputedFields: never
        Insert: {
          adquirente?: string | null
          canal?: string | null
          created_at?: string
          forma_pagamento_id: string
          id?: string
          lancamento_id: string
          meio_pagamento?: string | null
          modalidade?: string | null
          parcelas?: number
          responsavel_taxa?: string | null
          taxa_cliente_percentual?: number
          taxa_cliente_valor?: number
          taxa_definida_em?: string | null
          taxa_definida_por?: string | null
          taxa_motivo?: string | null
          taxa_origem?: string
          taxa_percentual?: number
          taxa_regra_id?: string | null
          taxa_valor?: number
          taxa_vigencia_inicio?: string | null
          valor: number
          valor_liquido?: never
          venda_pagamento_ordem?: number | null
        }
        Update: {
          adquirente?: string | null
          canal?: string | null
          created_at?: string
          forma_pagamento_id?: string
          id?: string
          lancamento_id?: string
          meio_pagamento?: string | null
          modalidade?: string | null
          parcelas?: number
          responsavel_taxa?: string | null
          taxa_cliente_percentual?: number
          taxa_cliente_valor?: number
          taxa_definida_em?: string | null
          taxa_definida_por?: string | null
          taxa_motivo?: string | null
          taxa_origem?: string
          taxa_percentual?: number
          taxa_regra_id?: string | null
          taxa_valor?: number
          taxa_vigencia_inicio?: string | null
          valor?: number
          valor_liquido?: never
          venda_pagamento_ordem?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "caixa_pagamentos_forma_pagamento_id_fkey"
            columns: ["forma_pagamento_id"]
            isOneToOne: false
            referencedRelation: "formas_pagamento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "caixa_pagamentos_lancamento_id_fkey"
            columns: ["lancamento_id"]
            isOneToOne: false
            referencedRelation: "caixa_lancamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "caixa_pagamentos_taxa_regra_id_fkey"
            columns: ["taxa_regra_id"]
            isOneToOne: false
            referencedRelation: "taxas_recebimento"
            referencedColumns: ["id"]
          },
        ]
      }
      cargos: {
        Row: {
          ativo: boolean
          created_at: string
          funcao_entrega: boolean
          id: string
          nome: string
          ordem: number
          setor_id: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          funcao_entrega?: boolean
          id?: string
          nome: string
          ordem?: number
          setor_id?: string | null
        }
        Update: {
          ativo?: boolean
          created_at?: string
          funcao_entrega?: boolean
          id?: string
          nome?: string
          ordem?: number
          setor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cargos_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      categorias_financeiras: {
        Row: {
          ativo: boolean
          created_at: string
          id: string
          nome: string
          ordem: number
          padrao_natureza: Database["public"]["Enums"]["despesa_natureza"]
          tipo: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          id?: string
          nome: string
          ordem?: number
          padrao_natureza?: Database["public"]["Enums"]["despesa_natureza"]
          tipo?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          id?: string
          nome?: string
          ordem?: number
          padrao_natureza?: Database["public"]["Enums"]["despesa_natureza"]
          tipo?: string
        }
        Relationships: []
      }
      categorias_pecas: {
        Row: {
          ativo: boolean
          created_at: string
          id: string
          nome: string
          ordem: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          id?: string
          nome: string
          ordem?: number
        }
        Update: {
          ativo?: boolean
          created_at?: string
          id?: string
          nome?: string
          ordem?: number
        }
        Relationships: []
      }
      centros_custo: {
        Row: {
          ativo: boolean
          created_at: string
          id: string
          nome: string
          ordem: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          id?: string
          nome: string
          ordem?: number
        }
        Update: {
          ativo?: boolean
          created_at?: string
          id?: string
          nome?: string
          ordem?: number
        }
        Relationships: []
      }
      clientes_cnpj: {
        Row: {
          ativo: boolean
          cnpj: string
          contato: string | null
          created_at: string
          created_by: string | null
          email_financeiro: string | null
          id: string
          nome_fantasia: string | null
          observacao: string | null
          razao_social: string
          telefone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          cnpj: string
          contato?: string | null
          created_at?: string
          created_by?: string | null
          email_financeiro?: string | null
          id?: string
          nome_fantasia?: string | null
          observacao?: string | null
          razao_social: string
          telefone?: string | null
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          cnpj?: string
          contato?: string | null
          created_at?: string
          created_by?: string | null
          email_financeiro?: string | null
          id?: string
          nome_fantasia?: string | null
          observacao?: string | null
          razao_social?: string
          telefone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clientes_cnpj_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      colaborador_adiantamentos: {
        Row: {
          colaborador_id: string
          competencia_desconto: string
          comprovante_path: string | null
          conta_bancaria_id: string | null
          created_at: string
          created_by: string | null
          data: string
          id: string
          motivo: string
          status: Database["public"]["Enums"]["adiantamento_status"]
          valor: number
        }
        ComputedFields: never
        Insert: {
          colaborador_id: string
          competencia_desconto: string
          comprovante_path?: string | null
          conta_bancaria_id?: string | null
          created_at?: string
          created_by?: string | null
          data: string
          id?: string
          motivo: string
          status?: Database["public"]["Enums"]["adiantamento_status"]
          valor: number
        }
        Update: {
          colaborador_id?: string
          competencia_desconto?: string
          comprovante_path?: string | null
          conta_bancaria_id?: string | null
          created_at?: string
          created_by?: string | null
          data?: string
          id?: string
          motivo?: string
          status?: Database["public"]["Enums"]["adiantamento_status"]
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "colaborador_adiantamentos_colaborador_id_fkey"
            columns: ["colaborador_id"]
            isOneToOne: false
            referencedRelation: "colaboradores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "colaborador_adiantamentos_colaborador_id_fkey"
            columns: ["colaborador_id"]
            isOneToOne: false
            referencedRelation: "colaboradores_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "colaborador_adiantamentos_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "contas_bancarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "colaborador_adiantamentos_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      colaborador_beneficios: {
        Row: {
          ativo: boolean
          colaborador_id: string
          created_at: string
          descricao: string | null
          fim_vigencia: string | null
          id: string
          inicio_vigencia: string
          tipo: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          colaborador_id: string
          created_at?: string
          descricao?: string | null
          fim_vigencia?: string | null
          id?: string
          inicio_vigencia: string
          tipo: string
          valor: number
        }
        Update: {
          ativo?: boolean
          colaborador_id?: string
          created_at?: string
          descricao?: string | null
          fim_vigencia?: string | null
          id?: string
          inicio_vigencia?: string
          tipo?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "colaborador_beneficios_colaborador_id_fkey"
            columns: ["colaborador_id"]
            isOneToOne: false
            referencedRelation: "colaboradores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "colaborador_beneficios_colaborador_id_fkey"
            columns: ["colaborador_id"]
            isOneToOne: false
            referencedRelation: "colaboradores_view"
            referencedColumns: ["id"]
          },
        ]
      }
      colaborador_salarios: {
        Row: {
          colaborador_id: string
          created_at: string
          created_by: string | null
          fim_vigencia: string | null
          id: string
          inicio_vigencia: string
          motivo: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          colaborador_id: string
          created_at?: string
          created_by?: string | null
          fim_vigencia?: string | null
          id?: string
          inicio_vigencia: string
          motivo?: string | null
          valor: number
        }
        Update: {
          colaborador_id?: string
          created_at?: string
          created_by?: string | null
          fim_vigencia?: string | null
          id?: string
          inicio_vigencia?: string
          motivo?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "colaborador_salarios_colaborador_id_fkey"
            columns: ["colaborador_id"]
            isOneToOne: false
            referencedRelation: "colaboradores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "colaborador_salarios_colaborador_id_fkey"
            columns: ["colaborador_id"]
            isOneToOne: false
            referencedRelation: "colaboradores_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "colaborador_salarios_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      colaboradores: {
        Row: {
          cargo_id: string | null
          created_at: string
          created_by: string | null
          data_admissao: string | null
          desligado_em: string | null
          email: string | null
          especialidade: string | null
          id: string
          motivo_desligamento: string | null
          nome: string
          nome_exibicao: string | null
          observacao: string | null
          recebe_comissao_entrega: boolean
          setor_id: string | null
          status: Database["public"]["Enums"]["colaborador_status"]
          telefone: string | null
          tipo_vinculo: string | null
          updated_at: string
          updated_by: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          cargo_id?: string | null
          created_at?: string
          created_by?: string | null
          data_admissao?: string | null
          desligado_em?: string | null
          email?: string | null
          especialidade?: string | null
          id?: string
          motivo_desligamento?: string | null
          nome: string
          nome_exibicao?: string | null
          observacao?: string | null
          recebe_comissao_entrega?: boolean
          setor_id?: string | null
          status?: Database["public"]["Enums"]["colaborador_status"]
          telefone?: string | null
          tipo_vinculo?: string | null
          updated_at?: string
          updated_by?: string | null
          user_id?: string | null
        }
        Update: {
          cargo_id?: string | null
          created_at?: string
          created_by?: string | null
          data_admissao?: string | null
          desligado_em?: string | null
          email?: string | null
          especialidade?: string | null
          id?: string
          motivo_desligamento?: string | null
          nome?: string
          nome_exibicao?: string | null
          observacao?: string | null
          recebe_comissao_entrega?: boolean
          setor_id?: string | null
          status?: Database["public"]["Enums"]["colaborador_status"]
          telefone?: string | null
          tipo_vinculo?: string | null
          updated_at?: string
          updated_by?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "colaboradores_cargo_id_fkey"
            columns: ["cargo_id"]
            isOneToOne: false
            referencedRelation: "cargos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "colaboradores_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "colaboradores_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "colaboradores_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      coletas_fotos: {
        Row: {
          created_at: string
          id: string
          solicitacao_id: string
          storage_path: string
          tipo: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          solicitacao_id: string
          storage_path: string
          tipo?: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          solicitacao_id?: string
          storage_path?: string
          tipo?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "coletas_fotos_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "coletas_solicitacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coletas_fotos_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      coletas_historico: {
        Row: {
          autor_id: string | null
          created_at: string
          id: string
          motivo: string | null
          solicitacao_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          autor_id?: string | null
          created_at?: string
          id?: string
          motivo?: string | null
          solicitacao_id: string
          status: string
        }
        Update: {
          autor_id?: string | null
          created_at?: string
          id?: string
          motivo?: string | null
          solicitacao_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "coletas_historico_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coletas_historico_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "coletas_solicitacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      coletas_solicitacoes: {
        Row: {
          apartamento: string | null
          assumido_em: string | null
          atribuido_em: string | null
          bairro: string | null
          canal_contato: string | null
          cancelado_em: string | null
          cancelado_por: string | null
          cep: string | null
          cidade: string | null
          cliente_nome: string
          coleta_origem_id: string | null
          complemento: string | null
          concluido_em: string | null
          concluido_por: string | null
          condominio: string | null
          cpf: string | null
          created_at: string
          created_by: string | null
          data_agendada: string | null
          delete_reason: string | null
          deleted_at: string | null
          deleted_by: string | null
          id: string
          indicado_por_nome: string | null
          indicado_por_telefone: string | null
          latitude: number | null
          link_expira_em: string | null
          link_gerado_em: string | null
          longitude: number | null
          maps_url: string | null
          marca_tv: string | null
          motivo_cancelamento: string | null
          motorista_id: string | null
          nao_realizada_em: string | null
          nao_realizada_motivo: string | null
          numero: string | null
          observacao: string | null
          observacao_conclusao: string | null
          origem_detalhe: string | null
          origem_id: string | null
          origem_original_id: string | null
          origem_preenchida_em: string | null
          origem_preenchida_por: string | null
          polegadas: number | null
          precisao: number | null
          preenchido_em: string | null
          referencia: string | null
          rua: string | null
          status: string
          telefone_alternativo: string | null
          tipo: string
          torre_bloco: string | null
          updated_at: string
          whatsapp: string
          whatsapp_aberto_em: string | null
          whatsapp_aberto_por: string | null
          whatsapp_aberturas: number
        }
        ComputedFields: never
        Insert: {
          apartamento?: string | null
          assumido_em?: string | null
          atribuido_em?: string | null
          bairro?: string | null
          canal_contato?: string | null
          cancelado_em?: string | null
          cancelado_por?: string | null
          cep?: string | null
          cidade?: string | null
          cliente_nome: string
          coleta_origem_id?: string | null
          complemento?: string | null
          concluido_em?: string | null
          concluido_por?: string | null
          condominio?: string | null
          cpf?: string | null
          created_at?: string
          created_by?: string | null
          data_agendada?: string | null
          delete_reason?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          indicado_por_nome?: string | null
          indicado_por_telefone?: string | null
          latitude?: number | null
          link_expira_em?: string | null
          link_gerado_em?: string | null
          longitude?: number | null
          maps_url?: string | null
          marca_tv?: string | null
          motivo_cancelamento?: string | null
          motorista_id?: string | null
          nao_realizada_em?: string | null
          nao_realizada_motivo?: string | null
          numero?: string | null
          observacao?: string | null
          observacao_conclusao?: string | null
          origem_detalhe?: string | null
          origem_id?: string | null
          origem_original_id?: string | null
          origem_preenchida_em?: string | null
          origem_preenchida_por?: string | null
          polegadas?: number | null
          precisao?: number | null
          preenchido_em?: string | null
          referencia?: string | null
          rua?: string | null
          status?: string
          telefone_alternativo?: string | null
          tipo: string
          torre_bloco?: string | null
          updated_at?: string
          whatsapp: string
          whatsapp_aberto_em?: string | null
          whatsapp_aberto_por?: string | null
          whatsapp_aberturas?: number
        }
        Update: {
          apartamento?: string | null
          assumido_em?: string | null
          atribuido_em?: string | null
          bairro?: string | null
          canal_contato?: string | null
          cancelado_em?: string | null
          cancelado_por?: string | null
          cep?: string | null
          cidade?: string | null
          cliente_nome?: string
          coleta_origem_id?: string | null
          complemento?: string | null
          concluido_em?: string | null
          concluido_por?: string | null
          condominio?: string | null
          cpf?: string | null
          created_at?: string
          created_by?: string | null
          data_agendada?: string | null
          delete_reason?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          indicado_por_nome?: string | null
          indicado_por_telefone?: string | null
          latitude?: number | null
          link_expira_em?: string | null
          link_gerado_em?: string | null
          longitude?: number | null
          maps_url?: string | null
          marca_tv?: string | null
          motivo_cancelamento?: string | null
          motorista_id?: string | null
          nao_realizada_em?: string | null
          nao_realizada_motivo?: string | null
          numero?: string | null
          observacao?: string | null
          observacao_conclusao?: string | null
          origem_detalhe?: string | null
          origem_id?: string | null
          origem_original_id?: string | null
          origem_preenchida_em?: string | null
          origem_preenchida_por?: string | null
          polegadas?: number | null
          precisao?: number | null
          preenchido_em?: string | null
          referencia?: string | null
          rua?: string | null
          status?: string
          telefone_alternativo?: string | null
          tipo?: string
          torre_bloco?: string | null
          updated_at?: string
          whatsapp?: string
          whatsapp_aberto_em?: string | null
          whatsapp_aberto_por?: string | null
          whatsapp_aberturas?: number
        }
        Relationships: [
          {
            foreignKeyName: "coletas_solicitacoes_cancelado_por_fkey"
            columns: ["cancelado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coletas_solicitacoes_coleta_origem_id_fkey"
            columns: ["coleta_origem_id"]
            isOneToOne: false
            referencedRelation: "coletas_solicitacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coletas_solicitacoes_concluido_por_fkey"
            columns: ["concluido_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coletas_solicitacoes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coletas_solicitacoes_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coletas_solicitacoes_motorista_id_fkey"
            columns: ["motorista_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coletas_solicitacoes_origem_id_fkey"
            columns: ["origem_id"]
            isOneToOne: false
            referencedRelation: "origens_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coletas_solicitacoes_origem_original_id_fkey"
            columns: ["origem_original_id"]
            isOneToOne: false
            referencedRelation: "origens_cliente"
            referencedColumns: ["id"]
          },
        ]
      }
      coletas_tokens: {
        Row: {
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          solicitacao_id: string
          token_hash: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          expires_at: string
          id?: string
          solicitacao_id: string
          token_hash: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          solicitacao_id?: string
          token_hash?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "coletas_tokens_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coletas_tokens_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "coletas_solicitacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      comissao_ajustes: {
        Row: {
          comissao_id: string
          created_at: string
          created_by: string | null
          id: string
          motivo: string
          tipo: Database["public"]["Enums"]["comissao_ajuste_tipo"]
          valor: number
        }
        ComputedFields: never
        Insert: {
          comissao_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          motivo: string
          tipo: Database["public"]["Enums"]["comissao_ajuste_tipo"]
          valor: number
        }
        Update: {
          comissao_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          motivo?: string
          tipo?: Database["public"]["Enums"]["comissao_ajuste_tipo"]
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "comissao_ajustes_comissao_id_fkey"
            columns: ["comissao_id"]
            isOneToOne: false
            referencedRelation: "comissoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissao_ajustes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      comissao_pagamento_itens: {
        Row: {
          comissao_id: string
          created_at: string
          id: string
          pagamento_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          comissao_id: string
          created_at?: string
          id?: string
          pagamento_id: string
          valor: number
        }
        Update: {
          comissao_id?: string
          created_at?: string
          id?: string
          pagamento_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "comissao_pagamento_itens_comissao_id_fkey"
            columns: ["comissao_id"]
            isOneToOne: true
            referencedRelation: "comissoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissao_pagamento_itens_pagamento_id_fkey"
            columns: ["pagamento_id"]
            isOneToOne: false
            referencedRelation: "comissao_pagamentos"
            referencedColumns: ["id"]
          },
        ]
      }
      comissao_pagamentos: {
        Row: {
          created_at: string
          data_fim: string | null
          data_inicio: string | null
          forma_pagamento_id: string | null
          id: string
          observacao: string | null
          pago_em: string
          responsavel_id: string
          tecnico_id: string
          valor_total: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_fim?: string | null
          data_inicio?: string | null
          forma_pagamento_id?: string | null
          id?: string
          observacao?: string | null
          pago_em?: string
          responsavel_id: string
          tecnico_id: string
          valor_total: number
        }
        Update: {
          created_at?: string
          data_fim?: string | null
          data_inicio?: string | null
          forma_pagamento_id?: string | null
          id?: string
          observacao?: string | null
          pago_em?: string
          responsavel_id?: string
          tecnico_id?: string
          valor_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "comissao_pagamentos_forma_pagamento_id_fkey"
            columns: ["forma_pagamento_id"]
            isOneToOne: false
            referencedRelation: "formas_pagamento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissao_pagamentos_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissao_pagamentos_tecnico_id_fkey"
            columns: ["tecnico_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      comissoes: {
        Row: {
          ajuste_total: number
          aprovada_em: string | null
          aprovada_por: string | null
          base_calculo: number | null
          caixa_lancamento_id: string | null
          cancelada_em: string | null
          cancelada_por: string | null
          conferida_em: string | null
          conferida_por: string | null
          created_at: string
          created_by: string | null
          custos_diretos: number
          data_referencia: string
          devolvida_em: string | null
          devolvida_por: string | null
          id: string
          liberada_em: string | null
          liberada_por: string | null
          mao_obra_em: string | null
          mao_obra_justificativa: string | null
          mao_obra_manual: number | null
          mao_obra_por: string | null
          motivo_cancelamento: string | null
          motivo_devolucao: string | null
          observacao: string | null
          os: string
          percentual: number | null
          premio_faixa: Json | null
          premio_mes: string | null
          premio_quantidade: number | null
          receita_liquida: number
          regra_comissao_id: string | null
          status: Database["public"]["Enums"]["comissao_status"]
          tecnico_id: string
          tipo_regra: Database["public"]["Enums"]["comissao_tipo_regra"] | null
          updated_at: string
          updated_by: string | null
          valor_aprovado: number | null
          valor_calculado: number | null
          valor_final: number | null
        }
        ComputedFields: never
        Insert: {
          ajuste_total?: number
          aprovada_em?: string | null
          aprovada_por?: string | null
          base_calculo?: number | null
          caixa_lancamento_id?: string | null
          cancelada_em?: string | null
          cancelada_por?: string | null
          conferida_em?: string | null
          conferida_por?: string | null
          created_at?: string
          created_by?: string | null
          custos_diretos?: number
          data_referencia: string
          devolvida_em?: string | null
          devolvida_por?: string | null
          id?: string
          liberada_em?: string | null
          liberada_por?: string | null
          mao_obra_em?: string | null
          mao_obra_justificativa?: string | null
          mao_obra_manual?: number | null
          mao_obra_por?: string | null
          motivo_cancelamento?: string | null
          motivo_devolucao?: string | null
          observacao?: string | null
          os: string
          percentual?: number | null
          premio_faixa?: Json | null
          premio_mes?: string | null
          premio_quantidade?: number | null
          receita_liquida?: number
          regra_comissao_id?: string | null
          status?: Database["public"]["Enums"]["comissao_status"]
          tecnico_id: string
          tipo_regra?: Database["public"]["Enums"]["comissao_tipo_regra"] | null
          updated_at?: string
          updated_by?: string | null
          valor_aprovado?: number | null
          valor_calculado?: number | null
          valor_final?: number | null
        }
        Update: {
          ajuste_total?: number
          aprovada_em?: string | null
          aprovada_por?: string | null
          base_calculo?: number | null
          caixa_lancamento_id?: string | null
          cancelada_em?: string | null
          cancelada_por?: string | null
          conferida_em?: string | null
          conferida_por?: string | null
          created_at?: string
          created_by?: string | null
          custos_diretos?: number
          data_referencia?: string
          devolvida_em?: string | null
          devolvida_por?: string | null
          id?: string
          liberada_em?: string | null
          liberada_por?: string | null
          mao_obra_em?: string | null
          mao_obra_justificativa?: string | null
          mao_obra_manual?: number | null
          mao_obra_por?: string | null
          motivo_cancelamento?: string | null
          motivo_devolucao?: string | null
          observacao?: string | null
          os?: string
          percentual?: number | null
          premio_faixa?: Json | null
          premio_mes?: string | null
          premio_quantidade?: number | null
          receita_liquida?: number
          regra_comissao_id?: string | null
          status?: Database["public"]["Enums"]["comissao_status"]
          tecnico_id?: string
          tipo_regra?: Database["public"]["Enums"]["comissao_tipo_regra"] | null
          updated_at?: string
          updated_by?: string | null
          valor_aprovado?: number | null
          valor_calculado?: number | null
          valor_final?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "comissoes_aprovada_por_fkey"
            columns: ["aprovada_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_caixa_lancamento_id_fkey"
            columns: ["caixa_lancamento_id"]
            isOneToOne: false
            referencedRelation: "caixa_lancamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_cancelada_por_fkey"
            columns: ["cancelada_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_conferida_por_fkey"
            columns: ["conferida_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_devolvida_por_fkey"
            columns: ["devolvida_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_liberada_por_fkey"
            columns: ["liberada_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_mao_obra_por_fkey"
            columns: ["mao_obra_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_regra_comissao_id_fkey"
            columns: ["regra_comissao_id"]
            isOneToOne: false
            referencedRelation: "regras_comissao"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_tecnico_id_fkey"
            columns: ["tecnico_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      comissoes_entrega: {
        Row: {
          avaliacao_confirmada: boolean
          avaliacao_observacao: string | null
          avaliacao_status: Database["public"]["Enums"]["avaliacao_conferencia_status"]
          bonificacao_solicitada: number
          bonificacao_validada: number
          caixa_lancamento_id: string
          conferencia_anexo_path: string | null
          conferencia_forma: string | null
          conferencia_obs: string | null
          conferido_em: string | null
          conferido_por: string | null
          created_at: string
          created_by: string | null
          entregador_id: string
          id: string
          motivo_status: string | null
          os: string | null
          pago_em: string | null
          pago_por: string | null
          status: Database["public"]["Enums"]["comissao_entrega_status"]
          tipo: Database["public"]["Enums"]["comissao_entrega_tipo"]
          updated_at: string
          updated_by: string | null
          validado_em: string | null
          validado_por: string | null
          valor: number
          valor_base: number
        }
        ComputedFields: never
        Insert: {
          avaliacao_confirmada?: boolean
          avaliacao_observacao?: string | null
          avaliacao_status?: Database["public"]["Enums"]["avaliacao_conferencia_status"]
          bonificacao_solicitada?: number
          bonificacao_validada?: number
          caixa_lancamento_id: string
          conferencia_anexo_path?: string | null
          conferencia_forma?: string | null
          conferencia_obs?: string | null
          conferido_em?: string | null
          conferido_por?: string | null
          created_at?: string
          created_by?: string | null
          entregador_id: string
          id?: string
          motivo_status?: string | null
          os?: string | null
          pago_em?: string | null
          pago_por?: string | null
          status?: Database["public"]["Enums"]["comissao_entrega_status"]
          tipo: Database["public"]["Enums"]["comissao_entrega_tipo"]
          updated_at?: string
          updated_by?: string | null
          validado_em?: string | null
          validado_por?: string | null
          valor: number
          valor_base?: number
        }
        Update: {
          avaliacao_confirmada?: boolean
          avaliacao_observacao?: string | null
          avaliacao_status?: Database["public"]["Enums"]["avaliacao_conferencia_status"]
          bonificacao_solicitada?: number
          bonificacao_validada?: number
          caixa_lancamento_id?: string
          conferencia_anexo_path?: string | null
          conferencia_forma?: string | null
          conferencia_obs?: string | null
          conferido_em?: string | null
          conferido_por?: string | null
          created_at?: string
          created_by?: string | null
          entregador_id?: string
          id?: string
          motivo_status?: string | null
          os?: string | null
          pago_em?: string | null
          pago_por?: string | null
          status?: Database["public"]["Enums"]["comissao_entrega_status"]
          tipo?: Database["public"]["Enums"]["comissao_entrega_tipo"]
          updated_at?: string
          updated_by?: string | null
          validado_em?: string | null
          validado_por?: string | null
          valor?: number
          valor_base?: number
        }
        Relationships: [
          {
            foreignKeyName: "comissoes_entrega_caixa_lancamento_id_fkey"
            columns: ["caixa_lancamento_id"]
            isOneToOne: false
            referencedRelation: "caixa_lancamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_entrega_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_entrega_entregador_id_fkey"
            columns: ["entregador_id"]
            isOneToOne: false
            referencedRelation: "colaboradores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_entrega_entregador_id_fkey"
            columns: ["entregador_id"]
            isOneToOne: false
            referencedRelation: "colaboradores_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_entrega_pago_por_fkey"
            columns: ["pago_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_entrega_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_entrega_validado_por_fkey"
            columns: ["validado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      comissoes_entrega_conferencias: {
        Row: {
          anexo_path: string | null
          comissao_id: string
          created_at: string
          forma: string | null
          id: string
          observacao: string | null
          status_anterior:
            | Database["public"]["Enums"]["avaliacao_conferencia_status"]
            | null
          status_final: Database["public"]["Enums"]["avaliacao_conferencia_status"]
          usuario_id: string
          valor_anterior: number | null
          valor_final: number
        }
        ComputedFields: never
        Insert: {
          anexo_path?: string | null
          comissao_id: string
          created_at?: string
          forma?: string | null
          id?: string
          observacao?: string | null
          status_anterior?:
            | Database["public"]["Enums"]["avaliacao_conferencia_status"]
            | null
          status_final: Database["public"]["Enums"]["avaliacao_conferencia_status"]
          usuario_id: string
          valor_anterior?: number | null
          valor_final: number
        }
        Update: {
          anexo_path?: string | null
          comissao_id?: string
          created_at?: string
          forma?: string | null
          id?: string
          observacao?: string | null
          status_anterior?:
            | Database["public"]["Enums"]["avaliacao_conferencia_status"]
            | null
          status_final?: Database["public"]["Enums"]["avaliacao_conferencia_status"]
          usuario_id?: string
          valor_anterior?: number | null
          valor_final?: number
        }
        Relationships: [
          {
            foreignKeyName: "comissoes_entrega_conferencias_comissao_id_fkey"
            columns: ["comissao_id"]
            isOneToOne: false
            referencedRelation: "comissoes_entrega"
            referencedColumns: ["id"]
          },
        ]
      }
      contas_bancarias: {
        Row: {
          agencia: string | null
          ativo: boolean
          banco: string | null
          created_at: string
          data_saldo_inicial: string | null
          id: string
          nome: string
          numero_conta: string | null
          saldo_inicial: number | null
          tipo: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          agencia?: string | null
          ativo?: boolean
          banco?: string | null
          created_at?: string
          data_saldo_inicial?: string | null
          id?: string
          nome: string
          numero_conta?: string | null
          saldo_inicial?: number | null
          tipo: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          agencia?: string | null
          ativo?: boolean
          banco?: string | null
          created_at?: string
          data_saldo_inicial?: string | null
          id?: string
          nome?: string
          numero_conta?: string | null
          saldo_inicial?: number | null
          tipo?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      contas_fixas: {
        Row: {
          ativa: boolean
          categoria_id: string | null
          centro_custo_id: string | null
          conta_bancaria_id: string | null
          created_at: string
          created_by: string | null
          descricao: string
          dia_vencimento: number
          fim: string | null
          fornecedor_id: string | null
          id: string
          inicio: string
          responsavel_id: string
          subcategoria_id: string | null
          updated_at: string
          updated_by: string | null
          valor_previsto: number
        }
        ComputedFields: never
        Insert: {
          ativa?: boolean
          categoria_id?: string | null
          centro_custo_id?: string | null
          conta_bancaria_id?: string | null
          created_at?: string
          created_by?: string | null
          descricao: string
          dia_vencimento: number
          fim?: string | null
          fornecedor_id?: string | null
          id?: string
          inicio: string
          responsavel_id: string
          subcategoria_id?: string | null
          updated_at?: string
          updated_by?: string | null
          valor_previsto: number
        }
        Update: {
          ativa?: boolean
          categoria_id?: string | null
          centro_custo_id?: string | null
          conta_bancaria_id?: string | null
          created_at?: string
          created_by?: string | null
          descricao?: string
          dia_vencimento?: number
          fim?: string | null
          fornecedor_id?: string | null
          id?: string
          inicio?: string
          responsavel_id?: string
          subcategoria_id?: string | null
          updated_at?: string
          updated_by?: string | null
          valor_previsto?: number
        }
        Relationships: [
          {
            foreignKeyName: "contas_fixas_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias_financeiras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_fixas_centro_custo_id_fkey"
            columns: ["centro_custo_id"]
            isOneToOne: false
            referencedRelation: "centros_custo"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_fixas_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "contas_bancarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_fixas_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_fixas_subcategoria_id_fkey"
            columns: ["subcategoria_id"]
            isOneToOne: false
            referencedRelation: "subcategorias_financeiras"
            referencedColumns: ["id"]
          },
        ]
      }
      contas_pagar: {
        Row: {
          cancelado_em: string | null
          cancelado_por: string | null
          categoria_id: string | null
          centro_custo_id: string | null
          competencia: string | null
          conta_bancaria_id: string | null
          conta_fixa_id: string | null
          created_at: string
          created_by: string | null
          data_emissao: string
          descricao: string
          despesa_id: string | null
          forma_pagamento_id: string | null
          fornecedor_id: string | null
          grupo_parcela: string | null
          id: string
          motivo_cancelamento: string | null
          motivo_reclassificacao: string | null
          natureza: Database["public"]["Enums"]["despesa_natureza"]
          observacao: string | null
          parcela_atual: number | null
          parcela_total: number | null
          recorrente: boolean
          responsavel_id: string
          status: Database["public"]["Enums"]["conta_pagar_status"]
          subcategoria_id: string | null
          updated_at: string
          updated_by: string | null
          valor_original: number
          valor_previsto: number | null
          vencimento: string
        }
        ComputedFields: never
        Insert: {
          cancelado_em?: string | null
          cancelado_por?: string | null
          categoria_id?: string | null
          centro_custo_id?: string | null
          competencia?: string | null
          conta_bancaria_id?: string | null
          conta_fixa_id?: string | null
          created_at?: string
          created_by?: string | null
          data_emissao: string
          descricao: string
          despesa_id?: string | null
          forma_pagamento_id?: string | null
          fornecedor_id?: string | null
          grupo_parcela?: string | null
          id?: string
          motivo_cancelamento?: string | null
          motivo_reclassificacao?: string | null
          natureza?: Database["public"]["Enums"]["despesa_natureza"]
          observacao?: string | null
          parcela_atual?: number | null
          parcela_total?: number | null
          recorrente?: boolean
          responsavel_id: string
          status?: Database["public"]["Enums"]["conta_pagar_status"]
          subcategoria_id?: string | null
          updated_at?: string
          updated_by?: string | null
          valor_original: number
          valor_previsto?: number | null
          vencimento: string
        }
        Update: {
          cancelado_em?: string | null
          cancelado_por?: string | null
          categoria_id?: string | null
          centro_custo_id?: string | null
          competencia?: string | null
          conta_bancaria_id?: string | null
          conta_fixa_id?: string | null
          created_at?: string
          created_by?: string | null
          data_emissao?: string
          descricao?: string
          despesa_id?: string | null
          forma_pagamento_id?: string | null
          fornecedor_id?: string | null
          grupo_parcela?: string | null
          id?: string
          motivo_cancelamento?: string | null
          motivo_reclassificacao?: string | null
          natureza?: Database["public"]["Enums"]["despesa_natureza"]
          observacao?: string | null
          parcela_atual?: number | null
          parcela_total?: number | null
          recorrente?: boolean
          responsavel_id?: string
          status?: Database["public"]["Enums"]["conta_pagar_status"]
          subcategoria_id?: string | null
          updated_at?: string
          updated_by?: string | null
          valor_original?: number
          valor_previsto?: number | null
          vencimento?: string
        }
        Relationships: [
          {
            foreignKeyName: "contas_pagar_cancelado_por_fkey"
            columns: ["cancelado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias_financeiras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_centro_custo_id_fkey"
            columns: ["centro_custo_id"]
            isOneToOne: false
            referencedRelation: "centros_custo"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "contas_bancarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_conta_fixa_id_fkey"
            columns: ["conta_fixa_id"]
            isOneToOne: false
            referencedRelation: "contas_fixas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_despesa_id_fkey"
            columns: ["despesa_id"]
            isOneToOne: false
            referencedRelation: "despesas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_forma_pagamento_id_fkey"
            columns: ["forma_pagamento_id"]
            isOneToOne: false
            referencedRelation: "formas_pagamento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_subcategoria_id_fkey"
            columns: ["subcategoria_id"]
            isOneToOne: false
            referencedRelation: "subcategorias_financeiras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      contas_pagar_pagamentos: {
        Row: {
          comprovante_path: string | null
          conta_pagar_id: string
          created_at: string
          data_pagamento: string
          estorno_de_id: string | null
          forma_pagamento_id: string | null
          id: string
          motivo_estorno: string | null
          observacao: string | null
          pago_por: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          comprovante_path?: string | null
          conta_pagar_id: string
          created_at?: string
          data_pagamento: string
          estorno_de_id?: string | null
          forma_pagamento_id?: string | null
          id?: string
          motivo_estorno?: string | null
          observacao?: string | null
          pago_por: string
          valor: number
        }
        Update: {
          comprovante_path?: string | null
          conta_pagar_id?: string
          created_at?: string
          data_pagamento?: string
          estorno_de_id?: string | null
          forma_pagamento_id?: string | null
          id?: string
          motivo_estorno?: string | null
          observacao?: string | null
          pago_por?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "contas_pagar_pagamentos_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: false
            referencedRelation: "contas_pagar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_pagamentos_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: false
            referencedRelation: "contas_pagar_saldos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_pagamentos_estorno_de_id_fkey"
            columns: ["estorno_de_id"]
            isOneToOne: false
            referencedRelation: "contas_pagar_pagamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_pagamentos_forma_pagamento_id_fkey"
            columns: ["forma_pagamento_id"]
            isOneToOne: false
            referencedRelation: "formas_pagamento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_pagamentos_pago_por_fkey"
            columns: ["pago_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      contas_receber: {
        Row: {
          boleto_situacao: string | null
          caixa_lancamento_id: string | null
          cancelado_em: string | null
          cancelado_por: string | null
          cliente: string
          cliente_cnpj_id: string | null
          competencia: string | null
          conta_bancaria_id: string | null
          created_at: string
          created_by: string | null
          data_compensacao: string | null
          data_compensacao_prevista: string | null
          data_emissao: string
          descricao: string
          documento: string | null
          grupo_parcela: string | null
          id: string
          motivo_cancelamento: string | null
          motivo_nao_compensado: string | null
          nota_fiscal: string | null
          observacao: string | null
          origem: string | null
          os: string | null
          parcela_atual: number | null
          parcela_total: number | null
          renegociado: boolean
          responsavel_id: string
          resposta_financeiro_em: string | null
          resposta_financeiro_por: string | null
          status: Database["public"]["Enums"]["conta_receber_status"]
          updated_at: string
          updated_by: string | null
          valor_creditado: number | null
          valor_original: number
          vencimento: string
          verificacao_solicitada_em: string | null
          verificacao_solicitada_por: string | null
        }
        ComputedFields: never
        Insert: {
          boleto_situacao?: string | null
          caixa_lancamento_id?: string | null
          cancelado_em?: string | null
          cancelado_por?: string | null
          cliente: string
          cliente_cnpj_id?: string | null
          competencia?: string | null
          conta_bancaria_id?: string | null
          created_at?: string
          created_by?: string | null
          data_compensacao?: string | null
          data_compensacao_prevista?: string | null
          data_emissao: string
          descricao: string
          documento?: string | null
          grupo_parcela?: string | null
          id?: string
          motivo_cancelamento?: string | null
          motivo_nao_compensado?: string | null
          nota_fiscal?: string | null
          observacao?: string | null
          origem?: string | null
          os?: string | null
          parcela_atual?: number | null
          parcela_total?: number | null
          renegociado?: boolean
          responsavel_id: string
          resposta_financeiro_em?: string | null
          resposta_financeiro_por?: string | null
          status?: Database["public"]["Enums"]["conta_receber_status"]
          updated_at?: string
          updated_by?: string | null
          valor_creditado?: number | null
          valor_original: number
          vencimento: string
          verificacao_solicitada_em?: string | null
          verificacao_solicitada_por?: string | null
        }
        Update: {
          boleto_situacao?: string | null
          caixa_lancamento_id?: string | null
          cancelado_em?: string | null
          cancelado_por?: string | null
          cliente?: string
          cliente_cnpj_id?: string | null
          competencia?: string | null
          conta_bancaria_id?: string | null
          created_at?: string
          created_by?: string | null
          data_compensacao?: string | null
          data_compensacao_prevista?: string | null
          data_emissao?: string
          descricao?: string
          documento?: string | null
          grupo_parcela?: string | null
          id?: string
          motivo_cancelamento?: string | null
          motivo_nao_compensado?: string | null
          nota_fiscal?: string | null
          observacao?: string | null
          origem?: string | null
          os?: string | null
          parcela_atual?: number | null
          parcela_total?: number | null
          renegociado?: boolean
          responsavel_id?: string
          resposta_financeiro_em?: string | null
          resposta_financeiro_por?: string | null
          status?: Database["public"]["Enums"]["conta_receber_status"]
          updated_at?: string
          updated_by?: string | null
          valor_creditado?: number | null
          valor_original?: number
          vencimento?: string
          verificacao_solicitada_em?: string | null
          verificacao_solicitada_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contas_receber_caixa_lancamento_id_fkey"
            columns: ["caixa_lancamento_id"]
            isOneToOne: false
            referencedRelation: "caixa_lancamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_cancelado_por_fkey"
            columns: ["cancelado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_cliente_cnpj_id_fkey"
            columns: ["cliente_cnpj_id"]
            isOneToOne: false
            referencedRelation: "clientes_cnpj"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "contas_bancarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      contas_receber_recebimentos: {
        Row: {
          caixa_lancamento_id: string | null
          conta_receber_id: string
          created_at: string
          data_recebimento: string
          estorno_de_id: string | null
          forma_pagamento_id: string | null
          id: string
          motivo_estorno: string | null
          observacao: string | null
          recebido_por: string
          referencia: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          caixa_lancamento_id?: string | null
          conta_receber_id: string
          created_at?: string
          data_recebimento: string
          estorno_de_id?: string | null
          forma_pagamento_id?: string | null
          id?: string
          motivo_estorno?: string | null
          observacao?: string | null
          recebido_por: string
          referencia?: string | null
          valor: number
        }
        Update: {
          caixa_lancamento_id?: string | null
          conta_receber_id?: string
          created_at?: string
          data_recebimento?: string
          estorno_de_id?: string | null
          forma_pagamento_id?: string | null
          id?: string
          motivo_estorno?: string | null
          observacao?: string | null
          recebido_por?: string
          referencia?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "contas_receber_recebimentos_caixa_lancamento_id_fkey"
            columns: ["caixa_lancamento_id"]
            isOneToOne: false
            referencedRelation: "caixa_lancamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_recebimentos_conta_receber_id_fkey"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "contas_receber"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_recebimentos_conta_receber_id_fkey"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "contas_receber_saldos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_recebimentos_estorno_de_id_fkey"
            columns: ["estorno_de_id"]
            isOneToOne: false
            referencedRelation: "contas_receber_recebimentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_recebimentos_forma_pagamento_id_fkey"
            columns: ["forma_pagamento_id"]
            isOneToOne: false
            referencedRelation: "formas_pagamento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_recebimentos_recebido_por_fkey"
            columns: ["recebido_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      contas_receber_vencimentos: {
        Row: {
          alterado_em: string
          alterado_por: string
          conta_receber_id: string
          id: string
          motivo: string
          vencimento_anterior: string
          vencimento_novo: string
        }
        ComputedFields: never
        Insert: {
          alterado_em?: string
          alterado_por: string
          conta_receber_id: string
          id?: string
          motivo: string
          vencimento_anterior: string
          vencimento_novo: string
        }
        Update: {
          alterado_em?: string
          alterado_por?: string
          conta_receber_id?: string
          id?: string
          motivo?: string
          vencimento_anterior?: string
          vencimento_novo?: string
        }
        Relationships: [
          {
            foreignKeyName: "contas_receber_vencimentos_alterado_por_fkey"
            columns: ["alterado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_vencimentos_conta_receber_id_fkey"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "contas_receber"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_vencimentos_conta_receber_id_fkey"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "contas_receber_saldos"
            referencedColumns: ["id"]
          },
        ]
      }
      custos_estornos: {
        Row: {
          created_at: string
          created_by: string | null
          custo_os_id: string
          id: string
          motivo: string
          quantidade: number
          valor: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          custo_os_id: string
          id?: string
          motivo: string
          quantidade: number
          valor: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          custo_os_id?: string
          id?: string
          motivo?: string
          quantidade?: number
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "custos_estornos_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custos_estornos_custo_os_id_fkey"
            columns: ["custo_os_id"]
            isOneToOne: false
            referencedRelation: "custos_os"
            referencedColumns: ["id"]
          },
        ]
      }
      custos_os: {
        Row: {
          cancelado_em: string | null
          cancelado_por: string | null
          categoria_id: string | null
          compatibilidade: string | null
          created_at: string
          created_by: string | null
          custo_total: number
          custo_unitario: number
          data_lancamento: string
          descricao: string
          devolvido_total: number
          fornecedor_id: string | null
          id: string
          marca: string | null
          modelo: string | null
          motivo_cancelamento: string | null
          observacao: string | null
          os: string
          quantidade: number
          registro_id: string | null
          status: Database["public"]["Enums"]["custo_os_status"]
          tecnico_id: string | null
          tipo_custo_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          cancelado_em?: string | null
          cancelado_por?: string | null
          categoria_id?: string | null
          compatibilidade?: string | null
          created_at?: string
          created_by?: string | null
          custo_total: number
          custo_unitario: number
          data_lancamento?: string
          descricao: string
          devolvido_total?: number
          fornecedor_id?: string | null
          id?: string
          marca?: string | null
          modelo?: string | null
          motivo_cancelamento?: string | null
          observacao?: string | null
          os: string
          quantidade?: number
          registro_id?: string | null
          status?: Database["public"]["Enums"]["custo_os_status"]
          tecnico_id?: string | null
          tipo_custo_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          cancelado_em?: string | null
          cancelado_por?: string | null
          categoria_id?: string | null
          compatibilidade?: string | null
          created_at?: string
          created_by?: string | null
          custo_total?: number
          custo_unitario?: number
          data_lancamento?: string
          descricao?: string
          devolvido_total?: number
          fornecedor_id?: string | null
          id?: string
          marca?: string | null
          modelo?: string | null
          motivo_cancelamento?: string | null
          observacao?: string | null
          os?: string
          quantidade?: number
          registro_id?: string | null
          status?: Database["public"]["Enums"]["custo_os_status"]
          tecnico_id?: string | null
          tipo_custo_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "custos_os_cancelado_por_fkey"
            columns: ["cancelado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custos_os_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias_pecas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custos_os_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custos_os_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custos_os_tecnico_id_fkey"
            columns: ["tecnico_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custos_os_tipo_custo_id_fkey"
            columns: ["tipo_custo_id"]
            isOneToOne: false
            referencedRelation: "tipos_custo"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custos_os_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      decisoes_pendentes: {
        Row: {
          contexto: string | null
          created_at: string
          criado_por: string | null
          descricao: string
          id: string
          prazo: string | null
          resolucao: string | null
          resolvido_em: string | null
          resolvido_por: string | null
          responsavel_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contexto?: string | null
          created_at?: string
          criado_por?: string | null
          descricao: string
          id?: string
          prazo?: string | null
          resolucao?: string | null
          resolvido_em?: string | null
          resolvido_por?: string | null
          responsavel_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          contexto?: string | null
          created_at?: string
          criado_por?: string | null
          descricao?: string
          id?: string
          prazo?: string | null
          resolucao?: string | null
          resolvido_em?: string | null
          resolvido_por?: string | null
          responsavel_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "decisoes_pendentes_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      descontos_autorizacoes: {
        Row: {
          cliente: string | null
          comentario: string | null
          created_at: string
          decidido_em: string | null
          decidido_por: string | null
          id: string
          lancamento_id: string | null
          limite_perfil: number | null
          motivo: string
          os: string | null
          percentual: number
          solicitado_em: string
          solicitado_por: string
          status: Database["public"]["Enums"]["desconto_autorizacao_status"]
          utilizado_em: string | null
          valor_desconto: number
          valor_original: number
        }
        ComputedFields: never
        Insert: {
          cliente?: string | null
          comentario?: string | null
          created_at?: string
          decidido_em?: string | null
          decidido_por?: string | null
          id?: string
          lancamento_id?: string | null
          limite_perfil?: number | null
          motivo: string
          os?: string | null
          percentual: number
          solicitado_em?: string
          solicitado_por: string
          status?: Database["public"]["Enums"]["desconto_autorizacao_status"]
          utilizado_em?: string | null
          valor_desconto: number
          valor_original: number
        }
        Update: {
          cliente?: string | null
          comentario?: string | null
          created_at?: string
          decidido_em?: string | null
          decidido_por?: string | null
          id?: string
          lancamento_id?: string | null
          limite_perfil?: number | null
          motivo?: string
          os?: string | null
          percentual?: number
          solicitado_em?: string
          solicitado_por?: string
          status?: Database["public"]["Enums"]["desconto_autorizacao_status"]
          utilizado_em?: string | null
          valor_desconto?: number
          valor_original?: number
        }
        Relationships: [
          {
            foreignKeyName: "descontos_autorizacoes_decidido_por_fkey"
            columns: ["decidido_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "descontos_autorizacoes_lancamento_id_fkey"
            columns: ["lancamento_id"]
            isOneToOne: false
            referencedRelation: "caixa_lancamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "descontos_autorizacoes_solicitado_por_fkey"
            columns: ["solicitado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      despesas: {
        Row: {
          cancelado_em: string | null
          cancelado_por: string | null
          categoria_id: string | null
          centro_custo_id: string | null
          competencia: string
          comprovante_path: string | null
          conta_bancaria_id: string | null
          conta_pagar_id: string | null
          created_at: string
          created_by: string | null
          custo_os_id: string | null
          data_lancamento: string
          descricao: string
          fornecedor_id: string | null
          id: string
          linha_negocio: string | null
          motivo_cancelamento: string | null
          motivo_reclassificacao: string | null
          natureza: Database["public"]["Enums"]["despesa_natureza"]
          observacao: string | null
          os_numero: string | null
          recorrente: boolean
          responsavel_id: string
          status: Database["public"]["Enums"]["despesa_status"]
          subcategoria_id: string | null
          updated_at: string
          updated_by: string | null
          valor: number
          vencimento: string | null
        }
        ComputedFields: never
        Insert: {
          cancelado_em?: string | null
          cancelado_por?: string | null
          categoria_id?: string | null
          centro_custo_id?: string | null
          competencia: string
          comprovante_path?: string | null
          conta_bancaria_id?: string | null
          conta_pagar_id?: string | null
          created_at?: string
          created_by?: string | null
          custo_os_id?: string | null
          data_lancamento: string
          descricao: string
          fornecedor_id?: string | null
          id?: string
          linha_negocio?: string | null
          motivo_cancelamento?: string | null
          motivo_reclassificacao?: string | null
          natureza?: Database["public"]["Enums"]["despesa_natureza"]
          observacao?: string | null
          os_numero?: string | null
          recorrente?: boolean
          responsavel_id: string
          status?: Database["public"]["Enums"]["despesa_status"]
          subcategoria_id?: string | null
          updated_at?: string
          updated_by?: string | null
          valor: number
          vencimento?: string | null
        }
        Update: {
          cancelado_em?: string | null
          cancelado_por?: string | null
          categoria_id?: string | null
          centro_custo_id?: string | null
          competencia?: string
          comprovante_path?: string | null
          conta_bancaria_id?: string | null
          conta_pagar_id?: string | null
          created_at?: string
          created_by?: string | null
          custo_os_id?: string | null
          data_lancamento?: string
          descricao?: string
          fornecedor_id?: string | null
          id?: string
          linha_negocio?: string | null
          motivo_cancelamento?: string | null
          motivo_reclassificacao?: string | null
          natureza?: Database["public"]["Enums"]["despesa_natureza"]
          observacao?: string | null
          os_numero?: string | null
          recorrente?: boolean
          responsavel_id?: string
          status?: Database["public"]["Enums"]["despesa_status"]
          subcategoria_id?: string | null
          updated_at?: string
          updated_by?: string | null
          valor?: number
          vencimento?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "despesas_cancelado_por_fkey"
            columns: ["cancelado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "despesas_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias_financeiras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "despesas_centro_custo_id_fkey"
            columns: ["centro_custo_id"]
            isOneToOne: false
            referencedRelation: "centros_custo"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "despesas_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "contas_bancarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "despesas_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: false
            referencedRelation: "contas_pagar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "despesas_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: false
            referencedRelation: "contas_pagar_saldos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "despesas_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "despesas_custo_os_id_fkey"
            columns: ["custo_os_id"]
            isOneToOne: false
            referencedRelation: "custos_os"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "despesas_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "despesas_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "despesas_subcategoria_id_fkey"
            columns: ["subcategoria_id"]
            isOneToOne: false
            referencedRelation: "subcategorias_financeiras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "despesas_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      escalas_modelos: {
        Row: {
          ativo: boolean
          autorizado_por: string | null
          excecoes: NonNullable<Json>
          id: string
          justificativa: string
          padroes: NonNullable<Json>
          participantes: NonNullable<Json>
          updated_at: string
          vigencia: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          autorizado_por?: string | null
          excecoes: NonNullable<Json>
          id: string
          justificativa: string
          padroes: NonNullable<Json>
          participantes: NonNullable<Json>
          updated_at?: string
          vigencia: string
        }
        Update: {
          ativo?: boolean
          autorizado_por?: string | null
          excecoes?: NonNullable<Json>
          id?: string
          justificativa?: string
          padroes?: NonNullable<Json>
          participantes?: NonNullable<Json>
          updated_at?: string
          vigencia?: string
        }
        Relationships: [
          {
            foreignKeyName: "escalas_modelos_autorizado_por_fkey"
            columns: ["autorizado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      escalas_parametros: {
        Row: {
          id: boolean
          regras: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          regras?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          id?: boolean
          regras?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      escalas_preferencias: {
        Row: {
          colaborador_id: string
          folgas: number[]
          funcao: string
          meta: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          colaborador_id: string
          folgas?: number[]
          funcao: string
          meta?: number
          updated_at?: string
        }
        Update: {
          colaborador_id?: string
          folgas?: number[]
          funcao?: string
          meta?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "escalas_preferencias_colaborador_id_fkey"
            columns: ["colaborador_id"]
            isOneToOne: true
            referencedRelation: "colaboradores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "escalas_preferencias_colaborador_id_fkey"
            columns: ["colaborador_id"]
            isOneToOne: true
            referencedRelation: "colaboradores_view"
            referencedColumns: ["id"]
          },
        ]
      }
      escalas_semanas: {
        Row: {
          bloqueio_publicacao: string | null
          edicao_manual: boolean
          equipe: NonNullable<Json>
          estado: string
          id: string
          inicio: string
          justificativa: string | null
          origem_modelo: string | null
          regras: NonNullable<Json>
          revisao: number
          semana_tipo: string | null
          updated_at: string
          updated_by: string
          vagas: NonNullable<Json>
          validacao: Json | null
        }
        ComputedFields: never
        Insert: {
          bloqueio_publicacao?: string | null
          edicao_manual?: boolean
          equipe?: NonNullable<Json>
          estado?: string
          id?: string
          inicio: string
          justificativa?: string | null
          origem_modelo?: string | null
          regras: NonNullable<Json>
          revisao?: number
          semana_tipo?: string | null
          updated_at?: string
          updated_by: string
          vagas?: NonNullable<Json>
          validacao?: Json | null
        }
        Update: {
          bloqueio_publicacao?: string | null
          edicao_manual?: boolean
          equipe?: NonNullable<Json>
          estado?: string
          id?: string
          inicio?: string
          justificativa?: string | null
          origem_modelo?: string | null
          regras?: NonNullable<Json>
          revisao?: number
          semana_tipo?: string | null
          updated_at?: string
          updated_by?: string
          vagas?: NonNullable<Json>
          validacao?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "escalas_semanas_origem_modelo_fkey"
            columns: ["origem_modelo"]
            isOneToOne: false
            referencedRelation: "escalas_modelos"
            referencedColumns: ["id"]
          },
        ]
      }
      escalas_versoes: {
        Row: {
          equipe: NonNullable<Json>
          escala_id: string
          id: string
          inicio: string
          justificativa: string | null
          publicado_em: string
          publicado_por: string
          regras: NonNullable<Json>
          vagas: NonNullable<Json>
          validacao: NonNullable<Json>
          versao: number
        }
        ComputedFields: never
        Insert: {
          equipe: NonNullable<Json>
          escala_id: string
          id?: string
          inicio: string
          justificativa?: string | null
          publicado_em?: string
          publicado_por: string
          regras: NonNullable<Json>
          vagas?: NonNullable<Json>
          validacao: NonNullable<Json>
          versao: number
        }
        Update: {
          equipe?: NonNullable<Json>
          escala_id?: string
          id?: string
          inicio?: string
          justificativa?: string | null
          publicado_em?: string
          publicado_por?: string
          regras?: NonNullable<Json>
          vagas?: NonNullable<Json>
          validacao?: NonNullable<Json>
          versao?: number
        }
        Relationships: [
          {
            foreignKeyName: "escalas_versoes_escala_id_fkey"
            columns: ["escala_id"]
            isOneToOne: false
            referencedRelation: "escalas_semanas"
            referencedColumns: ["id"]
          },
        ]
      }
      estoque_compatibilidades: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          item_id: string
          modelo: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          item_id: string
          modelo: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          item_id?: string
          modelo?: string
        }
        Relationships: [
          {
            foreignKeyName: "estoque_compatibilidades_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "estoque_itens"
            referencedColumns: ["id"]
          },
        ]
      }
      estoque_inventarios: {
        Row: {
          conferido_por: string | null
          created_at: string
          diferenca: number
          id: string
          item_id: string
          localizacao_id: string
          observacao: string | null
          quantidade_contada: number
          quantidade_sistema: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          conferido_por?: string | null
          created_at?: string
          diferenca: number
          id?: string
          item_id: string
          localizacao_id: string
          observacao?: string | null
          quantidade_contada: number
          quantidade_sistema: number
          updated_at?: string
        }
        Update: {
          conferido_por?: string | null
          created_at?: string
          diferenca?: number
          id?: string
          item_id?: string
          localizacao_id?: string
          observacao?: string | null
          quantidade_contada?: number
          quantidade_sistema?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "estoque_inventarios_conferido_por_fkey"
            columns: ["conferido_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estoque_inventarios_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "estoque_itens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estoque_inventarios_localizacao_id_fkey"
            columns: ["localizacao_id"]
            isOneToOne: false
            referencedRelation: "estoque_localizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      estoque_itens: {
        Row: {
          ativo: boolean
          codigo_placa: string | null
          condicao: string | null
          created_at: string
          created_by: string | null
          custo_unitario: number | null
          estoque_minimo: number
          id: string
          localizacao_id: string
          marca_id: string
          modelo: string
          observacao: string | null
          polegada: string | null
          quantidade: number
          quantidade_reservada: number
          teste: boolean
          tipo: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          codigo_placa?: string | null
          condicao?: string | null
          created_at?: string
          created_by?: string | null
          custo_unitario?: number | null
          estoque_minimo?: number
          id?: string
          localizacao_id: string
          marca_id: string
          modelo: string
          observacao?: string | null
          polegada?: string | null
          quantidade?: number
          quantidade_reservada?: number
          teste?: boolean
          tipo: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          ativo?: boolean
          codigo_placa?: string | null
          condicao?: string | null
          created_at?: string
          created_by?: string | null
          custo_unitario?: number | null
          estoque_minimo?: number
          id?: string
          localizacao_id?: string
          marca_id?: string
          modelo?: string
          observacao?: string | null
          polegada?: string | null
          quantidade?: number
          quantidade_reservada?: number
          teste?: boolean
          tipo?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "estoque_itens_localizacao_id_fkey"
            columns: ["localizacao_id"]
            isOneToOne: false
            referencedRelation: "estoque_localizacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estoque_itens_marca_id_fkey"
            columns: ["marca_id"]
            isOneToOne: false
            referencedRelation: "estoque_marcas"
            referencedColumns: ["id"]
          },
        ]
      }
      estoque_localizacoes: {
        Row: {
          ativo: boolean
          codigo: string
          created_at: string
          created_by: string | null
          descricao: string | null
          grupo: string
          id: string
          numero: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          codigo: string
          created_at?: string
          created_by?: string | null
          descricao?: string | null
          grupo: string
          id?: string
          numero: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          ativo?: boolean
          codigo?: string
          created_at?: string
          created_by?: string | null
          descricao?: string | null
          grupo?: string
          id?: string
          numero?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      estoque_marcas: {
        Row: {
          ativo: boolean
          created_at: string
          created_by: string | null
          id: string
          nome: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          nome: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          ativo?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          nome?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      estoque_movimentos: {
        Row: {
          created_at: string
          created_by: string | null
          custo_os_id: string | null
          custo_unitario: number | null
          destinatario: string | null
          estornado_em: string | null
          estorno_de: string | null
          id: string
          item_id: string
          lote: string | null
          motivo: string
          observacao: string | null
          os: string | null
          quantidade: number
          reserva_id: string | null
          saldo_anterior: number
          saldo_posterior: number
          tecnico_id: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          custo_os_id?: string | null
          custo_unitario?: number | null
          destinatario?: string | null
          estornado_em?: string | null
          estorno_de?: string | null
          id?: string
          item_id: string
          lote?: string | null
          motivo: string
          observacao?: string | null
          os?: string | null
          quantidade: number
          reserva_id?: string | null
          saldo_anterior: number
          saldo_posterior: number
          tecnico_id?: string | null
          tipo: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          custo_os_id?: string | null
          custo_unitario?: number | null
          destinatario?: string | null
          estornado_em?: string | null
          estorno_de?: string | null
          id?: string
          item_id?: string
          lote?: string | null
          motivo?: string
          observacao?: string | null
          os?: string | null
          quantidade?: number
          reserva_id?: string | null
          saldo_anterior?: number
          saldo_posterior?: number
          tecnico_id?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "estoque_movimentos_custo_os_id_fkey"
            columns: ["custo_os_id"]
            isOneToOne: false
            referencedRelation: "custos_os"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estoque_movimentos_estorno_de_fkey"
            columns: ["estorno_de"]
            isOneToOne: false
            referencedRelation: "estoque_movimentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estoque_movimentos_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "estoque_itens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estoque_movimentos_tecnico_id_fkey"
            columns: ["tecnico_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      estoque_reservas: {
        Row: {
          created_at: string
          created_by: string | null
          encerrada_em: string | null
          id: string
          item_id: string
          motivo_cancelamento: string | null
          movimento_id: string | null
          observacao: string | null
          os: string | null
          quantidade: number
          quantidade_entregue: number
          quantidade_original: number | null
          solicitacao_id: string | null
          status: string
          tecnico_id: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          encerrada_em?: string | null
          id?: string
          item_id: string
          motivo_cancelamento?: string | null
          movimento_id?: string | null
          observacao?: string | null
          os?: string | null
          quantidade: number
          quantidade_entregue?: number
          quantidade_original?: number | null
          solicitacao_id?: string | null
          status?: string
          tecnico_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          encerrada_em?: string | null
          id?: string
          item_id?: string
          motivo_cancelamento?: string | null
          movimento_id?: string | null
          observacao?: string | null
          os?: string | null
          quantidade?: number
          quantidade_entregue?: number
          quantidade_original?: number | null
          solicitacao_id?: string | null
          status?: string
          tecnico_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "estoque_reservas_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "estoque_itens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estoque_reservas_movimento_id_fkey"
            columns: ["movimento_id"]
            isOneToOne: false
            referencedRelation: "estoque_movimentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estoque_reservas_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "estoque_solicitacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estoque_reservas_tecnico_id_fkey"
            columns: ["tecnico_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      estoque_solicitacoes: {
        Row: {
          analisado_em: string | null
          analisado_por: string | null
          created_at: string
          created_by: string | null
          id: string
          item_id: string
          motivo_rejeicao: string | null
          observacao: string | null
          os: string
          quantidade: number
          quantidade_entregue: number
          quantidade_reservada: number
          status: string
          tecnico_id: string
          teste: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          analisado_em?: string | null
          analisado_por?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          item_id: string
          motivo_rejeicao?: string | null
          observacao?: string | null
          os: string
          quantidade: number
          quantidade_entregue?: number
          quantidade_reservada?: number
          status?: string
          tecnico_id: string
          teste?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          analisado_em?: string | null
          analisado_por?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          item_id?: string
          motivo_rejeicao?: string | null
          observacao?: string | null
          os?: string
          quantidade?: number
          quantidade_entregue?: number
          quantidade_reservada?: number
          status?: string
          tecnico_id?: string
          teste?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "estoque_solicitacoes_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "estoque_itens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estoque_solicitacoes_tecnico_id_fkey"
            columns: ["tecnico_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      eventos_seguranca: {
        Row: {
          created_at: string
          detalhes: NonNullable<Json>
          email: string | null
          id: string
          modulo: string | null
          rota: string | null
          tipo: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detalhes?: NonNullable<Json>
          email?: string | null
          id?: string
          modulo?: string | null
          rota?: string | null
          tipo: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          detalhes?: NonNullable<Json>
          email?: string | null
          id?: string
          modulo?: string | null
          rota?: string | null
          tipo?: string
          user_id?: string | null
        }
        Relationships: []
      }
      fechamentos_operacionais_semanais: {
        Row: {
          ano: number
          created_at: string
          entradas: number
          entradas_em: string | null
          entradas_fonte: string
          entradas_por: string | null
          entregas: number
          fechado_em: string | null
          fechado_por: string | null
          fim_periodo: string
          id: string
          inicio_periodo: string
          motivo_reabertura: string | null
          reaberto_em: string | null
          reaberto_por: string | null
          saldo: number
          semana: number
          snapshot: Json | null
          status: string
          taxa_saida: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ano: number
          created_at?: string
          entradas?: number
          entradas_em?: string | null
          entradas_fonte?: string
          entradas_por?: string | null
          entregas?: number
          fechado_em?: string | null
          fechado_por?: string | null
          fim_periodo: string
          id?: string
          inicio_periodo: string
          motivo_reabertura?: string | null
          reaberto_em?: string | null
          reaberto_por?: string | null
          saldo?: number
          semana: number
          snapshot?: Json | null
          status?: string
          taxa_saida?: number | null
          updated_at?: string
        }
        Update: {
          ano?: number
          created_at?: string
          entradas?: number
          entradas_em?: string | null
          entradas_fonte?: string
          entradas_por?: string | null
          entregas?: number
          fechado_em?: string | null
          fechado_por?: string | null
          fim_periodo?: string
          id?: string
          inicio_periodo?: string
          motivo_reabertura?: string | null
          reaberto_em?: string | null
          reaberto_por?: string | null
          saldo?: number
          semana?: number
          snapshot?: Json | null
          status?: string
          taxa_saida?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fechamentos_operacionais_semanais_entradas_por_fkey"
            columns: ["entradas_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fechamentos_operacionais_semanais_fechado_por_fkey"
            columns: ["fechado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fechamentos_operacionais_semanais_reaberto_por_fkey"
            columns: ["reaberto_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      folha_colaboradores: {
        Row: {
          colaborador_id: string
          competencia_id: string
          conferida_em: string | null
          conferida_por: string | null
          created_at: string
          id: string
          status: Database["public"]["Enums"]["folha_item_status"]
        }
        ComputedFields: never
        Insert: {
          colaborador_id: string
          competencia_id: string
          conferida_em?: string | null
          conferida_por?: string | null
          created_at?: string
          id?: string
          status?: Database["public"]["Enums"]["folha_item_status"]
        }
        Update: {
          colaborador_id?: string
          competencia_id?: string
          conferida_em?: string | null
          conferida_por?: string | null
          created_at?: string
          id?: string
          status?: Database["public"]["Enums"]["folha_item_status"]
        }
        Relationships: [
          {
            foreignKeyName: "folha_colaboradores_colaborador_id_fkey"
            columns: ["colaborador_id"]
            isOneToOne: false
            referencedRelation: "colaboradores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "folha_colaboradores_colaborador_id_fkey"
            columns: ["colaborador_id"]
            isOneToOne: false
            referencedRelation: "colaboradores_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "folha_colaboradores_competencia_id_fkey"
            columns: ["competencia_id"]
            isOneToOne: false
            referencedRelation: "folha_competencias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "folha_colaboradores_conferida_por_fkey"
            columns: ["conferida_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      folha_competencias: {
        Row: {
          aprovada_em: string | null
          aprovada_por: string | null
          competencia: string
          created_at: string
          created_by: string | null
          fechada_em: string | null
          fechada_por: string | null
          id: string
          motivo_reabertura: string | null
          observacao: string | null
          reaberta_em: string | null
          reaberta_por: string | null
          status: Database["public"]["Enums"]["folha_competencia_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aprovada_em?: string | null
          aprovada_por?: string | null
          competencia: string
          created_at?: string
          created_by?: string | null
          fechada_em?: string | null
          fechada_por?: string | null
          id?: string
          motivo_reabertura?: string | null
          observacao?: string | null
          reaberta_em?: string | null
          reaberta_por?: string | null
          status?: Database["public"]["Enums"]["folha_competencia_status"]
          updated_at?: string
        }
        Update: {
          aprovada_em?: string | null
          aprovada_por?: string | null
          competencia?: string
          created_at?: string
          created_by?: string | null
          fechada_em?: string | null
          fechada_por?: string | null
          id?: string
          motivo_reabertura?: string | null
          observacao?: string | null
          reaberta_em?: string | null
          reaberta_por?: string | null
          status?: Database["public"]["Enums"]["folha_competencia_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "folha_competencias_aprovada_por_fkey"
            columns: ["aprovada_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "folha_competencias_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "folha_competencias_fechada_por_fkey"
            columns: ["fechada_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "folha_competencias_reaberta_por_fkey"
            columns: ["reaberta_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      folha_lancamentos: {
        Row: {
          cancelado_em: string | null
          cancelado_por: string | null
          colaborador_id: string
          comissao_quitada_pela_folha: boolean
          competencia_id: string
          created_at: string
          created_by: string | null
          descricao: string | null
          id: string
          motivo_cancelamento: string | null
          natureza: Database["public"]["Enums"]["folha_natureza"]
          observacao: string | null
          origem: string
          referencia_id: string | null
          tipo_lancamento_id: string
          updated_at: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          cancelado_em?: string | null
          cancelado_por?: string | null
          colaborador_id: string
          comissao_quitada_pela_folha?: boolean
          competencia_id: string
          created_at?: string
          created_by?: string | null
          descricao?: string | null
          id?: string
          motivo_cancelamento?: string | null
          natureza: Database["public"]["Enums"]["folha_natureza"]
          observacao?: string | null
          origem?: string
          referencia_id?: string | null
          tipo_lancamento_id: string
          updated_at?: string
          valor: number
        }
        Update: {
          cancelado_em?: string | null
          cancelado_por?: string | null
          colaborador_id?: string
          comissao_quitada_pela_folha?: boolean
          competencia_id?: string
          created_at?: string
          created_by?: string | null
          descricao?: string | null
          id?: string
          motivo_cancelamento?: string | null
          natureza?: Database["public"]["Enums"]["folha_natureza"]
          observacao?: string | null
          origem?: string
          referencia_id?: string | null
          tipo_lancamento_id?: string
          updated_at?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "folha_lancamentos_cancelado_por_fkey"
            columns: ["cancelado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "folha_lancamentos_colaborador_id_fkey"
            columns: ["colaborador_id"]
            isOneToOne: false
            referencedRelation: "colaboradores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "folha_lancamentos_colaborador_id_fkey"
            columns: ["colaborador_id"]
            isOneToOne: false
            referencedRelation: "colaboradores_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "folha_lancamentos_competencia_id_fkey"
            columns: ["competencia_id"]
            isOneToOne: false
            referencedRelation: "folha_competencias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "folha_lancamentos_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "folha_lancamentos_tipo_lancamento_id_fkey"
            columns: ["tipo_lancamento_id"]
            isOneToOne: false
            referencedRelation: "folha_tipos_lancamento"
            referencedColumns: ["id"]
          },
        ]
      }
      folha_pagamentos: {
        Row: {
          colaborador_id: string
          competencia_id: string
          comprovante_path: string | null
          conta_bancaria_id: string | null
          created_at: string
          created_by: string | null
          data_pagamento: string
          estorno_de_id: string | null
          forma_pagamento_id: string | null
          id: string
          lancamento_id: string | null
          motivo_estorno: string | null
          observacao: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          colaborador_id: string
          competencia_id: string
          comprovante_path?: string | null
          conta_bancaria_id?: string | null
          created_at?: string
          created_by?: string | null
          data_pagamento: string
          estorno_de_id?: string | null
          forma_pagamento_id?: string | null
          id?: string
          lancamento_id?: string | null
          motivo_estorno?: string | null
          observacao?: string | null
          valor: number
        }
        Update: {
          colaborador_id?: string
          competencia_id?: string
          comprovante_path?: string | null
          conta_bancaria_id?: string | null
          created_at?: string
          created_by?: string | null
          data_pagamento?: string
          estorno_de_id?: string | null
          forma_pagamento_id?: string | null
          id?: string
          lancamento_id?: string | null
          motivo_estorno?: string | null
          observacao?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "folha_pagamentos_colaborador_id_fkey"
            columns: ["colaborador_id"]
            isOneToOne: false
            referencedRelation: "colaboradores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "folha_pagamentos_colaborador_id_fkey"
            columns: ["colaborador_id"]
            isOneToOne: false
            referencedRelation: "colaboradores_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "folha_pagamentos_competencia_id_fkey"
            columns: ["competencia_id"]
            isOneToOne: false
            referencedRelation: "folha_competencias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "folha_pagamentos_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "contas_bancarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "folha_pagamentos_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "folha_pagamentos_estorno_de_id_fkey"
            columns: ["estorno_de_id"]
            isOneToOne: false
            referencedRelation: "folha_pagamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "folha_pagamentos_forma_pagamento_id_fkey"
            columns: ["forma_pagamento_id"]
            isOneToOne: false
            referencedRelation: "formas_pagamento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "folha_pagamentos_lancamento_id_fkey"
            columns: ["lancamento_id"]
            isOneToOne: false
            referencedRelation: "folha_lancamentos"
            referencedColumns: ["id"]
          },
        ]
      }
      folha_tipos_lancamento: {
        Row: {
          ativo: boolean
          created_at: string
          id: string
          natureza: Database["public"]["Enums"]["folha_natureza"]
          nome: string
          ordem: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          id?: string
          natureza: Database["public"]["Enums"]["folha_natureza"]
          nome: string
          ordem?: number
        }
        Update: {
          ativo?: boolean
          created_at?: string
          id?: string
          natureza?: Database["public"]["Enums"]["folha_natureza"]
          nome?: string
          ordem?: number
        }
        Relationships: []
      }
      formas_pagamento: {
        Row: {
          ativo: boolean
          conta_bancaria_id: string | null
          created_at: string
          eh_dinheiro: boolean
          id: string
          liquidacao_imediata: boolean
          max_parcelas: number
          meio_taxa: string | null
          nome: string
          observacao: string | null
          ordem: number
          permite_parcelamento: boolean
          prazo_liquidacao_dias: number
          taxa_padrao_percentual: number
          tipo: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          conta_bancaria_id?: string | null
          created_at?: string
          eh_dinheiro?: boolean
          id?: string
          liquidacao_imediata?: boolean
          max_parcelas?: number
          meio_taxa?: string | null
          nome: string
          observacao?: string | null
          ordem?: number
          permite_parcelamento?: boolean
          prazo_liquidacao_dias?: number
          taxa_padrao_percentual?: number
          tipo?: string
        }
        Update: {
          ativo?: boolean
          conta_bancaria_id?: string | null
          created_at?: string
          eh_dinheiro?: boolean
          id?: string
          liquidacao_imediata?: boolean
          max_parcelas?: number
          meio_taxa?: string | null
          nome?: string
          observacao?: string | null
          ordem?: number
          permite_parcelamento?: boolean
          prazo_liquidacao_dias?: number
          taxa_padrao_percentual?: number
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "formas_pagamento_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "contas_bancarias"
            referencedColumns: ["id"]
          },
        ]
      }
      formas_pagamento_taxas: {
        Row: {
          created_at: string
          forma_pagamento_id: string
          id: string
          parcelas: number
          taxa_percentual: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          forma_pagamento_id: string
          id?: string
          parcelas: number
          taxa_percentual?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          forma_pagamento_id?: string
          id?: string
          parcelas?: number
          taxa_percentual?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "formas_pagamento_taxas_forma_pagamento_id_fkey"
            columns: ["forma_pagamento_id"]
            isOneToOne: false
            referencedRelation: "formas_pagamento"
            referencedColumns: ["id"]
          },
        ]
      }
      fornecedores: {
        Row: {
          ativo: boolean
          categoria: string | null
          created_at: string
          email: string | null
          id: string
          nome: string
          nome_fantasia: string | null
          observacao: string | null
          telefone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          categoria?: string | null
          created_at?: string
          email?: string | null
          id?: string
          nome: string
          nome_fantasia?: string | null
          observacao?: string | null
          telefone?: string | null
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          categoria?: string | null
          created_at?: string
          email?: string | null
          id?: string
          nome?: string
          nome_fantasia?: string | null
          observacao?: string | null
          telefone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      metas_empresa: {
        Row: {
          created_at: string
          created_by: string | null
          data_fim: string
          data_inicio: string
          id: string
          linha_negocio: Database["public"]["Enums"]["grupo_receita"] | null
          nome: string
          observacao: string | null
          periodo_tipo: string
          principal: boolean
          responsavel_id: string | null
          status: Database["public"]["Enums"]["meta_status"]
          tipo: string
          unidade: string
          updated_at: string
          updated_by: string | null
          valor_alvo: number
          metas_empresa_detalhe: Json | null
        }
        ComputedFields: "metas_empresa_detalhe"
        Insert: {
          created_at?: string
          created_by?: string | null
          data_fim: string
          data_inicio: string
          id?: string
          linha_negocio?: Database["public"]["Enums"]["grupo_receita"] | null
          nome: string
          observacao?: string | null
          periodo_tipo?: string
          principal?: boolean
          responsavel_id?: string | null
          status?: Database["public"]["Enums"]["meta_status"]
          tipo: string
          unidade?: string
          updated_at?: string
          updated_by?: string | null
          valor_alvo: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          data_fim?: string
          data_inicio?: string
          id?: string
          linha_negocio?: Database["public"]["Enums"]["grupo_receita"] | null
          nome?: string
          observacao?: string | null
          periodo_tipo?: string
          principal?: boolean
          responsavel_id?: string | null
          status?: Database["public"]["Enums"]["meta_status"]
          tipo?: string
          unidade?: string
          updated_at?: string
          updated_by?: string | null
          valor_alvo?: number
        }
        Relationships: [
          {
            foreignKeyName: "metas_empresa_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "metas_empresa_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "metas_empresa_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      metas_tecnicos: {
        Row: {
          ativo: boolean
          created_at: string
          created_by: string | null
          fim: string
          id: string
          inicio: string
          periodo_tipo: string
          quantidade_meta: number | null
          status: Database["public"]["Enums"]["meta_status"]
          tecnico_id: string
          tipo_meta: string
          updated_at: string
          updated_by: string | null
          valor_meta: number | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          created_by?: string | null
          fim: string
          id?: string
          inicio: string
          periodo_tipo: string
          quantidade_meta?: number | null
          status?: Database["public"]["Enums"]["meta_status"]
          tecnico_id: string
          tipo_meta: string
          updated_at?: string
          updated_by?: string | null
          valor_meta?: number | null
        }
        Update: {
          ativo?: boolean
          created_at?: string
          created_by?: string | null
          fim?: string
          id?: string
          inicio?: string
          periodo_tipo?: string
          quantidade_meta?: number | null
          status?: Database["public"]["Enums"]["meta_status"]
          tecnico_id?: string
          tipo_meta?: string
          updated_at?: string
          updated_by?: string | null
          valor_meta?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "metas_tecnicos_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "metas_tecnicos_tecnico_id_fkey"
            columns: ["tecnico_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "metas_tecnicos_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      modules: {
        Row: {
          key: string
          label: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          key: string
          label: string
          sort_order?: number
        }
        Update: {
          key?: string
          label?: string
          sort_order?: number
        }
        Relationships: []
      }
      motivos_pendencia: {
        Row: {
          ativo: boolean
          created_at: string
          id: string
          nome: string
          ordem: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          id?: string
          nome: string
          ordem?: number
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          id?: string
          nome?: string
          ordem?: number
          updated_at?: string
        }
        Relationships: []
      }
      motorista_expedientes: {
        Row: {
          created_at: string
          fim: string | null
          id: string
          inicio: string
          motorista_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fim?: string | null
          id?: string
          inicio?: string
          motorista_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          fim?: string | null
          id?: string
          inicio?: string
          motorista_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "motorista_expedientes_motorista_id_fkey"
            columns: ["motorista_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      motorista_localizacoes: {
        Row: {
          bairro: string | null
          expediente_id: string
          id: string
          latitude: number
          longitude: number
          motorista_id: string
          precisao: number | null
          registrado_em: string
        }
        ComputedFields: never
        Insert: {
          bairro?: string | null
          expediente_id: string
          id?: string
          latitude: number
          longitude: number
          motorista_id: string
          precisao?: number | null
          registrado_em?: string
        }
        Update: {
          bairro?: string | null
          expediente_id?: string
          id?: string
          latitude?: number
          longitude?: number
          motorista_id?: string
          precisao?: number | null
          registrado_em?: string
        }
        Relationships: [
          {
            foreignKeyName: "motorista_localizacoes_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "motorista_expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "motorista_localizacoes_motorista_id_fkey"
            columns: ["motorista_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      niveis_desempenho: {
        Row: {
          ativo: boolean
          created_at: string
          id: string
          nome: string
          ordem: number
          percentual_maximo: number | null
          percentual_minimo: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          id?: string
          nome: string
          ordem?: number
          percentual_maximo?: number | null
          percentual_minimo?: number
        }
        Update: {
          ativo?: boolean
          created_at?: string
          id?: string
          nome?: string
          ordem?: number
          percentual_maximo?: number | null
          percentual_minimo?: number
        }
        Relationships: []
      }
      origens_cliente: {
        Row: {
          ativo: boolean
          created_at: string
          id: string
          nome: string
          ordem: number
          requer_detalhe: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          id?: string
          nome: string
          ordem?: number
          requer_detalhe?: boolean
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          id?: string
          nome?: string
          ordem?: number
          requer_detalhe?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      pendencias_operacionais: {
        Row: {
          cliente: string | null
          created_at: string
          created_by: string | null
          data_entrada: string
          fechamento_id: string | null
          id: string
          marca: string | null
          modelo: string | null
          motivo_id: string
          observacao: string | null
          os: string
          polegadas: number | null
          status: string
          tecnico_id: string | null
          ultima_movimentacao: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cliente?: string | null
          created_at?: string
          created_by?: string | null
          data_entrada?: string
          fechamento_id?: string | null
          id?: string
          marca?: string | null
          modelo?: string | null
          motivo_id: string
          observacao?: string | null
          os: string
          polegadas?: number | null
          status?: string
          tecnico_id?: string | null
          ultima_movimentacao?: string
          updated_at?: string
        }
        Update: {
          cliente?: string | null
          created_at?: string
          created_by?: string | null
          data_entrada?: string
          fechamento_id?: string | null
          id?: string
          marca?: string | null
          modelo?: string | null
          motivo_id?: string
          observacao?: string | null
          os?: string
          polegadas?: number | null
          status?: string
          tecnico_id?: string | null
          ultima_movimentacao?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pendencias_operacionais_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pendencias_operacionais_fechamento_id_fkey"
            columns: ["fechamento_id"]
            isOneToOne: false
            referencedRelation: "fechamentos_operacionais_semanais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pendencias_operacionais_motivo_id_fkey"
            columns: ["motivo_id"]
            isOneToOne: false
            referencedRelation: "motivos_pendencia"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pendencias_operacionais_tecnico_id_fkey"
            columns: ["tecnico_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pendencias_operacionais_historico: {
        Row: {
          created_at: string
          id: string
          motivo_anterior: string | null
          motivo_novo: string
          observacao: string | null
          pendencia_id: string
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          motivo_anterior?: string | null
          motivo_novo: string
          observacao?: string | null
          pendencia_id: string
          usuario_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          motivo_anterior?: string | null
          motivo_novo?: string
          observacao?: string | null
          pendencia_id?: string
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pendencias_operacionais_historico_pendencia_id_fkey"
            columns: ["pendencia_id"]
            isOneToOne: false
            referencedRelation: "pendencias_operacionais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pendencias_operacionais_historico_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      producao_fotos: {
        Row: {
          created_at: string
          descricao: string | null
          id: string
          producao_id: string
          storage_path: string
          tipo: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descricao?: string | null
          id?: string
          producao_id: string
          storage_path: string
          tipo?: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          descricao?: string | null
          id?: string
          producao_id?: string
          storage_path?: string
          tipo?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "producao_fotos_producao_id_fkey"
            columns: ["producao_id"]
            isOneToOne: false
            referencedRelation: "producao_tecnica"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "producao_fotos_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      producao_tecnica: {
        Row: {
          cliente: string | null
          created_at: string
          data_execucao: string
          defeito_relatado: string | null
          diagnostico: string | null
          enviado_em: string | null
          id: string
          marca_tv: string | null
          modelo_tv: string | null
          motivo_rejeicao: string | null
          observacao: string | null
          os: string
          pecas_descricao: string | null
          polegadas: number | null
          retorno_garantia: boolean
          servico_executado: string
          status: Database["public"]["Enums"]["producao_status"]
          tecnico_id: string
          tipo_servico_id: string | null
          updated_at: string
          validado_em: string | null
          validado_por: string | null
          valor_mao_obra: number | null
          valor_servico: number | null
        }
        ComputedFields: never
        Insert: {
          cliente?: string | null
          created_at?: string
          data_execucao?: string
          defeito_relatado?: string | null
          diagnostico?: string | null
          enviado_em?: string | null
          id?: string
          marca_tv?: string | null
          modelo_tv?: string | null
          motivo_rejeicao?: string | null
          observacao?: string | null
          os: string
          pecas_descricao?: string | null
          polegadas?: number | null
          retorno_garantia?: boolean
          servico_executado: string
          status?: Database["public"]["Enums"]["producao_status"]
          tecnico_id: string
          tipo_servico_id?: string | null
          updated_at?: string
          validado_em?: string | null
          validado_por?: string | null
          valor_mao_obra?: number | null
          valor_servico?: number | null
        }
        Update: {
          cliente?: string | null
          created_at?: string
          data_execucao?: string
          defeito_relatado?: string | null
          diagnostico?: string | null
          enviado_em?: string | null
          id?: string
          marca_tv?: string | null
          modelo_tv?: string | null
          motivo_rejeicao?: string | null
          observacao?: string | null
          os?: string
          pecas_descricao?: string | null
          polegadas?: number | null
          retorno_garantia?: boolean
          servico_executado?: string
          status?: Database["public"]["Enums"]["producao_status"]
          tecnico_id?: string
          tipo_servico_id?: string | null
          updated_at?: string
          validado_em?: string | null
          validado_por?: string | null
          valor_mao_obra?: number | null
          valor_servico?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "producao_tecnica_tecnico_id_fkey"
            columns: ["tecnico_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "producao_tecnica_tipo_servico_id_fkey"
            columns: ["tipo_servico_id"]
            isOneToOne: false
            referencedRelation: "tipos_servico_tecnico"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "producao_tecnica_validado_por_fkey"
            columns: ["validado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      producao_tecnico_alteracoes: {
        Row: {
          created_at: string
          id: string
          motivo: string
          producao_id: string
          tecnico_anterior: string | null
          tecnico_novo: string | null
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          motivo: string
          producao_id: string
          tecnico_anterior?: string | null
          tecnico_novo?: string | null
          usuario_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          motivo?: string
          producao_id?: string
          tecnico_anterior?: string | null
          tecnico_novo?: string | null
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "producao_tecnico_alteracoes_producao_id_fkey"
            columns: ["producao_id"]
            isOneToOne: false
            referencedRelation: "producao_tecnica"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "producao_tecnico_alteracoes_tecnico_anterior_fkey"
            columns: ["tecnico_anterior"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "producao_tecnico_alteracoes_tecnico_novo_fkey"
            columns: ["tecnico_novo"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "producao_tecnico_alteracoes_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      producao_validacoes: {
        Row: {
          acao: string
          comentario: string | null
          created_at: string
          id: string
          producao_id: string
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          acao: string
          comentario?: string | null
          created_at?: string
          id?: string
          producao_id: string
          usuario_id?: string | null
        }
        Update: {
          acao?: string
          comentario?: string | null
          created_at?: string
          id?: string
          producao_id?: string
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "producao_validacoes_producao_id_fkey"
            columns: ["producao_id"]
            isOneToOne: false
            referencedRelation: "producao_tecnica"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "producao_validacoes_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          active: boolean
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string
          id: string
          status: Database["public"]["Enums"]["usuario_status"]
          status_alterado_em: string | null
          status_alterado_por: string | null
          status_motivo: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          id: string
          status?: Database["public"]["Enums"]["usuario_status"]
          status_alterado_em?: string | null
          status_alterado_por?: string | null
          status_motivo?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          status?: Database["public"]["Enums"]["usuario_status"]
          status_alterado_em?: string | null
          status_alterado_por?: string | null
          status_motivo?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_status_alterado_por_fkey"
            columns: ["status_alterado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limit_publico: {
        Row: {
          acao: string
          chave: string
          created_at: string
          id: string
          janela_inicio: string
          tentativas: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acao: string
          chave: string
          created_at?: string
          id?: string
          janela_inicio?: string
          tentativas?: number
          updated_at?: string
        }
        Update: {
          acao?: string
          chave?: string
          created_at?: string
          id?: string
          janela_inicio?: string
          tentativas?: number
          updated_at?: string
        }
        Relationships: []
      }
      recebimentos_conferencias: {
        Row: {
          caixa_pagamento_id: string
          conferido_em: string
          conferido_por: string | null
          conta_bancaria_id: string | null
          data_credito: string | null
          id: string
          itens_conferidos: string[] | null
          itens_divergentes: string[] | null
          motivo: string | null
          status: string
          valor_liquido_real: number | null
        }
        ComputedFields: never
        Insert: {
          caixa_pagamento_id: string
          conferido_em?: string
          conferido_por?: string | null
          conta_bancaria_id?: string | null
          data_credito?: string | null
          id?: string
          itens_conferidos?: string[] | null
          itens_divergentes?: string[] | null
          motivo?: string | null
          status?: string
          valor_liquido_real?: number | null
        }
        Update: {
          caixa_pagamento_id?: string
          conferido_em?: string
          conferido_por?: string | null
          conta_bancaria_id?: string | null
          data_credito?: string | null
          id?: string
          itens_conferidos?: string[] | null
          itens_divergentes?: string[] | null
          motivo?: string | null
          status?: string
          valor_liquido_real?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "recebimentos_conferencias_caixa_pagamento_id_fkey"
            columns: ["caixa_pagamento_id"]
            isOneToOne: true
            referencedRelation: "caixa_pagamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recebimentos_conferencias_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "contas_bancarias"
            referencedColumns: ["id"]
          },
        ]
      }
      regras_comissao: {
        Row: {
          ativo: boolean
          created_at: string
          created_by: string | null
          fim_vigencia: string | null
          id: string
          inicio_vigencia: string
          modalidade: string | null
          observacao: string | null
          percentual: number | null
          servico_descricao: string | null
          tecnico_id: string
          tipo_regra: Database["public"]["Enums"]["comissao_tipo_regra"]
          updated_at: string
          updated_by: string | null
          valor_fixo: number | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          created_by?: string | null
          fim_vigencia?: string | null
          id?: string
          inicio_vigencia: string
          modalidade?: string | null
          observacao?: string | null
          percentual?: number | null
          servico_descricao?: string | null
          tecnico_id: string
          tipo_regra: Database["public"]["Enums"]["comissao_tipo_regra"]
          updated_at?: string
          updated_by?: string | null
          valor_fixo?: number | null
        }
        Update: {
          ativo?: boolean
          created_at?: string
          created_by?: string | null
          fim_vigencia?: string | null
          id?: string
          inicio_vigencia?: string
          modalidade?: string | null
          observacao?: string | null
          percentual?: number | null
          servico_descricao?: string | null
          tecnico_id?: string
          tipo_regra?: Database["public"]["Enums"]["comissao_tipo_regra"]
          updated_at?: string
          updated_by?: string | null
          valor_fixo?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "regras_comissao_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regras_comissao_tecnico_id_fkey"
            columns: ["tecnico_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regras_comissao_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      regras_comissao_faixas: {
        Row: {
          created_at: string
          id: string
          maximo: number | null
          minimo: number
          regra_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          maximo?: number | null
          minimo: number
          regra_id: string
          valor: number
        }
        Update: {
          created_at?: string
          id?: string
          maximo?: number | null
          minimo?: number
          regra_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "regras_comissao_faixas_regra_id_fkey"
            columns: ["regra_id"]
            isOneToOne: false
            referencedRelation: "regras_comissao"
            referencedColumns: ["id"]
          },
        ]
      }
      relatorios_snapshots: {
        Row: {
          comissao: number
          competencia: string
          created_at: string
          custos: number
          despesas: number
          faturamento: number
          folha: number
          gerado_por: string | null
          id: string
          margem: number
          os_faturadas: number
          producao_validada: number
          receita_liquida: number
          resultado: number
          servicos_validados: number
          ticket_medio: number
        }
        ComputedFields: never
        Insert: {
          comissao?: number
          competencia: string
          created_at?: string
          custos?: number
          despesas?: number
          faturamento?: number
          folha?: number
          gerado_por?: string | null
          id?: string
          margem?: number
          os_faturadas?: number
          producao_validada?: number
          receita_liquida?: number
          resultado?: number
          servicos_validados?: number
          ticket_medio?: number
        }
        Update: {
          comissao?: number
          competencia?: string
          created_at?: string
          custos?: number
          despesas?: number
          faturamento?: number
          folha?: number
          gerado_por?: string | null
          id?: string
          margem?: number
          os_faturadas?: number
          producao_validada?: number
          receita_liquida?: number
          resultado?: number
          servicos_validados?: number
          ticket_medio?: number
        }
        Relationships: [
          {
            foreignKeyName: "relatorios_snapshots_gerado_por_fkey"
            columns: ["gerado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      resumo_execucoes: {
        Row: {
          executado_em: string
          executado_por: string | null
          id: string
          mensagem: string | null
          origem: string
          periodo_fim: string | null
          periodo_inicio: string | null
          resumo_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          executado_em?: string
          executado_por?: string | null
          id?: string
          mensagem?: string | null
          origem: string
          periodo_fim?: string | null
          periodo_inicio?: string | null
          resumo_id?: string | null
          status: string
        }
        Update: {
          executado_em?: string
          executado_por?: string | null
          id?: string
          mensagem?: string | null
          origem?: string
          periodo_fim?: string | null
          periodo_inicio?: string | null
          resumo_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "resumo_execucoes_resumo_id_fkey"
            columns: ["resumo_id"]
            isOneToOne: false
            referencedRelation: "resumos_executivos"
            referencedColumns: ["id"]
          },
        ]
      }
      resumos_executivos: {
        Row: {
          created_at: string
          gerado_por: string | null
          id: string
          indicadores: NonNullable<Json>
          narrativa: NonNullable<Json>
          narrativa_origem: string
          origem_geracao: string
          periodo_fim: string
          periodo_inicio: string
          prioridades: NonNullable<Json>
          regras: NonNullable<Json>
          revisado: boolean
          revisado_em: string | null
          revisado_por: string | null
          tipo: string
          versao: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          gerado_por?: string | null
          id?: string
          indicadores: NonNullable<Json>
          narrativa?: NonNullable<Json>
          narrativa_origem?: string
          origem_geracao?: string
          periodo_fim: string
          periodo_inicio: string
          prioridades?: NonNullable<Json>
          regras?: NonNullable<Json>
          revisado?: boolean
          revisado_em?: string | null
          revisado_por?: string | null
          tipo?: string
          versao?: number
        }
        Update: {
          created_at?: string
          gerado_por?: string | null
          id?: string
          indicadores?: NonNullable<Json>
          narrativa?: NonNullable<Json>
          narrativa_origem?: string
          origem_geracao?: string
          periodo_fim?: string
          periodo_inicio?: string
          prioridades?: NonNullable<Json>
          regras?: NonNullable<Json>
          revisado?: boolean
          revisado_em?: string | null
          revisado_por?: string | null
          tipo?: string
          versao?: number
        }
        Relationships: []
      }
      role_permissions: {
        Row: {
          action: Database["public"]["Enums"]["permission_action"]
          id: string
          module_key: string
          role: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          action: Database["public"]["Enums"]["permission_action"]
          id?: string
          module_key: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          action?: Database["public"]["Enums"]["permission_action"]
          id?: string
          module_key?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_module_key_fkey"
            columns: ["module_key"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["key"]
          },
        ]
      }
      setores: {
        Row: {
          ativo: boolean
          created_at: string
          id: string
          nome: string
          ordem: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          id?: string
          nome: string
          ordem?: number
        }
        Update: {
          ativo?: boolean
          created_at?: string
          id?: string
          nome?: string
          ordem?: number
        }
        Relationships: []
      }
      settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      subcategorias_financeiras: {
        Row: {
          ativo: boolean
          categoria_id: string
          created_at: string
          id: string
          nome: string
          ordem: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          categoria_id: string
          created_at?: string
          id?: string
          nome: string
          ordem?: number
        }
        Update: {
          ativo?: boolean
          categoria_id?: string
          created_at?: string
          id?: string
          nome?: string
          ordem?: number
        }
        Relationships: [
          {
            foreignKeyName: "subcategorias_financeiras_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias_financeiras"
            referencedColumns: ["id"]
          },
        ]
      }
      taxas_recebimento: {
        Row: {
          adquirente: string
          ativo: boolean
          canal: string
          created_at: string
          id: string
          meio_pagamento: string
          modalidade: string
          observacao: string | null
          parcelas: number
          responsavel_taxa: string
          taxa_cliente_percentual: number
          taxa_percentual: number
          updated_at: string
          updated_by: string | null
          vigencia_fim: string | null
          vigencia_inicio: string
        }
        ComputedFields: never
        Insert: {
          adquirente: string
          ativo?: boolean
          canal: string
          created_at?: string
          id?: string
          meio_pagamento: string
          modalidade?: string
          observacao?: string | null
          parcelas?: number
          responsavel_taxa?: string
          taxa_cliente_percentual?: number
          taxa_percentual?: number
          updated_at?: string
          updated_by?: string | null
          vigencia_fim?: string | null
          vigencia_inicio?: string
        }
        Update: {
          adquirente?: string
          ativo?: boolean
          canal?: string
          created_at?: string
          id?: string
          meio_pagamento?: string
          modalidade?: string
          observacao?: string | null
          parcelas?: number
          responsavel_taxa?: string
          taxa_cliente_percentual?: number
          taxa_percentual?: number
          updated_at?: string
          updated_by?: string | null
          vigencia_fim?: string | null
          vigencia_inicio?: string
        }
        Relationships: [
          {
            foreignKeyName: "taxas_recebimento_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      terceirizados_lote_itens: {
        Row: {
          ajuste_manual: boolean
          created_at: string
          data_execucao: string | null
          descricao_servico: string
          duplicidade_autorizada: boolean
          id: string
          lote_id: string
          marca: string | null
          modelo: string | null
          motivo_duplicidade: string | null
          observacao: string | null
          os: string | null
          polegadas: number | null
          prestador_id: string
          referencia: string | null
          status: string
          tipo_servico: string | null
          updated_at: string
          valor_devido_prestador: number
        }
        ComputedFields: never
        Insert: {
          ajuste_manual?: boolean
          created_at?: string
          data_execucao?: string | null
          descricao_servico: string
          duplicidade_autorizada?: boolean
          id?: string
          lote_id: string
          marca?: string | null
          modelo?: string | null
          motivo_duplicidade?: string | null
          observacao?: string | null
          os?: string | null
          polegadas?: number | null
          prestador_id: string
          referencia?: string | null
          status?: string
          tipo_servico?: string | null
          updated_at?: string
          valor_devido_prestador?: number
        }
        Update: {
          ajuste_manual?: boolean
          created_at?: string
          data_execucao?: string | null
          descricao_servico?: string
          duplicidade_autorizada?: boolean
          id?: string
          lote_id?: string
          marca?: string | null
          modelo?: string | null
          motivo_duplicidade?: string | null
          observacao?: string | null
          os?: string | null
          polegadas?: number | null
          prestador_id?: string
          referencia?: string | null
          status?: string
          tipo_servico?: string | null
          updated_at?: string
          valor_devido_prestador?: number
        }
        Relationships: [
          {
            foreignKeyName: "terceirizados_lote_itens_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "terceirizados_lotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "terceirizados_lote_itens_prestador_id_fkey"
            columns: ["prestador_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
        ]
      }
      terceirizados_lotes: {
        Row: {
          arquivo_original: string | null
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          competencia: string
          confirmed_at: string | null
          confirmed_by: string | null
          conta_pagar_id: string | null
          created_at: string
          created_by: string | null
          descricao: string | null
          devolvido_em: string | null
          devolvido_motivo: string | null
          devolvido_por: string | null
          id: string
          idempotency_key: string | null
          origem_lote: string
          prestador_id: string
          quantidade_itens: number
          released_to_finance_at: string | null
          released_to_finance_by: string | null
          status: Database["public"]["Enums"]["terceirizado_lote_status"]
          teste: boolean
          total_esperado: number | null
          updated_at: string
          valor_total: number
          terceirizados_status_financeiro: string | null
        }
        ComputedFields: "terceirizados_status_financeiro"
        Insert: {
          arquivo_original?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          competencia: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          conta_pagar_id?: string | null
          created_at?: string
          created_by?: string | null
          descricao?: string | null
          devolvido_em?: string | null
          devolvido_motivo?: string | null
          devolvido_por?: string | null
          id?: string
          idempotency_key?: string | null
          origem_lote?: string
          prestador_id: string
          quantidade_itens?: number
          released_to_finance_at?: string | null
          released_to_finance_by?: string | null
          status?: Database["public"]["Enums"]["terceirizado_lote_status"]
          teste?: boolean
          total_esperado?: number | null
          updated_at?: string
          valor_total?: number
        }
        Update: {
          arquivo_original?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          competencia?: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          conta_pagar_id?: string | null
          created_at?: string
          created_by?: string | null
          descricao?: string | null
          devolvido_em?: string | null
          devolvido_motivo?: string | null
          devolvido_por?: string | null
          id?: string
          idempotency_key?: string | null
          origem_lote?: string
          prestador_id?: string
          quantidade_itens?: number
          released_to_finance_at?: string | null
          released_to_finance_by?: string | null
          status?: Database["public"]["Enums"]["terceirizado_lote_status"]
          teste?: boolean
          total_esperado?: number | null
          updated_at?: string
          valor_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "terceirizados_lotes_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: false
            referencedRelation: "contas_pagar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "terceirizados_lotes_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: false
            referencedRelation: "contas_pagar_saldos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "terceirizados_lotes_devolvido_por_fkey"
            columns: ["devolvido_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "terceirizados_lotes_prestador_id_fkey"
            columns: ["prestador_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
        ]
      }
      tipos_custo: {
        Row: {
          ativo: boolean
          created_at: string
          eh_peca: boolean
          id: string
          nome: string
          ordem: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          eh_peca?: boolean
          id?: string
          nome: string
          ordem?: number
        }
        Update: {
          ativo?: boolean
          created_at?: string
          eh_peca?: boolean
          id?: string
          nome?: string
          ordem?: number
        }
        Relationships: []
      }
      tipos_receita: {
        Row: {
          ativo: boolean
          created_at: string
          grupo_receita: Database["public"]["Enums"]["grupo_receita"] | null
          id: string
          nome: string
          ordem: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          grupo_receita?: Database["public"]["Enums"]["grupo_receita"] | null
          id?: string
          nome: string
          ordem?: number
        }
        Update: {
          ativo?: boolean
          created_at?: string
          grupo_receita?: Database["public"]["Enums"]["grupo_receita"] | null
          id?: string
          nome?: string
          ordem?: number
        }
        Relationships: []
      }
      tipos_servico_tecnico: {
        Row: {
          ativo: boolean
          categoria: string | null
          created_at: string
          id: string
          nome: string
          ordem: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          categoria?: string | null
          created_at?: string
          id?: string
          nome: string
          ordem?: number
        }
        Update: {
          ativo?: boolean
          categoria?: string | null
          created_at?: string
          id?: string
          nome?: string
          ordem?: number
        }
        Relationships: []
      }
      tributos: {
        Row: {
          base_calculo: number
          cancelado_em: string | null
          competencia: string
          confirmado_em: string | null
          created_at: string
          created_by: string | null
          id: string
          metodo: Database["public"]["Enums"]["tributo_metodo"]
          motivo_cancelamento: string | null
          observacao: string | null
          pago_em: string | null
          percentual: number | null
          responsavel_id: string | null
          status: Database["public"]["Enums"]["tributo_status"]
          tipo: string
          updated_at: string
          updated_by: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          base_calculo?: number
          cancelado_em?: string | null
          competencia: string
          confirmado_em?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          metodo?: Database["public"]["Enums"]["tributo_metodo"]
          motivo_cancelamento?: string | null
          observacao?: string | null
          pago_em?: string | null
          percentual?: number | null
          responsavel_id?: string | null
          status?: Database["public"]["Enums"]["tributo_status"]
          tipo?: string
          updated_at?: string
          updated_by?: string | null
          valor?: number
        }
        Update: {
          base_calculo?: number
          cancelado_em?: string | null
          competencia?: string
          confirmado_em?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          metodo?: Database["public"]["Enums"]["tributo_metodo"]
          motivo_cancelamento?: string | null
          observacao?: string | null
          pago_em?: string | null
          percentual?: number | null
          responsavel_id?: string | null
          status?: Database["public"]["Enums"]["tributo_status"]
          tipo?: string
          updated_at?: string
          updated_by?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "tributos_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tributos_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tributos_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_permissions: {
        Row: {
          action: Database["public"]["Enums"]["permission_action"]
          allowed: boolean
          created_at: string
          id: string
          module_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: Database["public"]["Enums"]["permission_action"]
          allowed?: boolean
          created_at?: string
          id?: string
          module_key: string
          user_id: string
        }
        Update: {
          action?: Database["public"]["Enums"]["permission_action"]
          allowed?: boolean
          created_at?: string
          id?: string
          module_key?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_permissions_module_key_fkey"
            columns: ["module_key"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["key"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      colaboradores_view: {
        Row: {
          cargo_funcao_entrega: boolean | null
          cargo_id: string | null
          cargo_nome: string | null
          created_at: string | null
          created_by: string | null
          data_admissao: string | null
          desligado_em: string | null
          email: string | null
          id: string | null
          motivo_desligamento: string | null
          nome: string | null
          nome_exibicao: string | null
          observacao: string | null
          recebe_comissao_entrega: boolean | null
          salario_atual: number | null
          setor_id: string | null
          setor_nome: string | null
          status: Database["public"]["Enums"]["colaborador_status"] | null
          telefone: string | null
          tipo_vinculo: string | null
          updated_at: string | null
          updated_by: string | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "colaboradores_cargo_id_fkey"
            columns: ["cargo_id"]
            isOneToOne: false
            referencedRelation: "cargos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "colaboradores_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "colaboradores_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "colaboradores_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      contas_pagar_saldos: {
        Row: {
          cancelado_em: string | null
          categoria_id: string | null
          centro_custo_id: string | null
          competencia: string | null
          conta_bancaria_id: string | null
          conta_fixa_id: string | null
          created_at: string | null
          data_emissao: string | null
          descricao: string | null
          despesa_id: string | null
          dias_atraso: number | null
          forma_pagamento_id: string | null
          fornecedor_id: string | null
          fornecedor_nome: string | null
          grupo_parcela: string | null
          id: string | null
          motivo_cancelamento: string | null
          motivo_reclassificacao: string | null
          natureza: Database["public"]["Enums"]["despesa_natureza"] | null
          observacao: string | null
          parcela_atual: number | null
          parcela_total: number | null
          recorrente: boolean | null
          responsavel_id: string | null
          responsavel_nome: string | null
          saldo: number | null
          status: Database["public"]["Enums"]["conta_pagar_status"] | null
          subcategoria_id: string | null
          valor_original: number | null
          valor_pago: number | null
          valor_previsto: number | null
          vencido: boolean | null
          vencimento: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "contas_pagar_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias_financeiras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_centro_custo_id_fkey"
            columns: ["centro_custo_id"]
            isOneToOne: false
            referencedRelation: "centros_custo"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_conta_bancaria_id_fkey"
            columns: ["conta_bancaria_id"]
            isOneToOne: false
            referencedRelation: "contas_bancarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_conta_fixa_id_fkey"
            columns: ["conta_fixa_id"]
            isOneToOne: false
            referencedRelation: "contas_fixas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_despesa_id_fkey"
            columns: ["despesa_id"]
            isOneToOne: false
            referencedRelation: "despesas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_forma_pagamento_id_fkey"
            columns: ["forma_pagamento_id"]
            isOneToOne: false
            referencedRelation: "formas_pagamento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_subcategoria_id_fkey"
            columns: ["subcategoria_id"]
            isOneToOne: false
            referencedRelation: "subcategorias_financeiras"
            referencedColumns: ["id"]
          },
        ]
      }
      contas_receber_saldos: {
        Row: {
          cancelado_em: string | null
          cliente: string | null
          competencia: string | null
          created_at: string | null
          data_emissao: string | null
          descricao: string | null
          dias_atraso: number | null
          grupo_parcela: string | null
          id: string | null
          motivo_cancelamento: string | null
          observacao: string | null
          origem: string | null
          os: string | null
          parcela_atual: number | null
          parcela_total: number | null
          responsavel_id: string | null
          responsavel_nome: string | null
          saldo: number | null
          status: Database["public"]["Enums"]["conta_receber_status"] | null
          valor_original: number | null
          valor_recebido: number | null
          vencido: boolean | null
          vencimento: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "contas_receber_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      folha_resumo_colaborador: {
        Row: {
          cargo_nome: string | null
          colaborador_id: string | null
          colaborador_nome: string | null
          competencia: string | null
          competencia_id: string | null
          competencia_status:
            | Database["public"]["Enums"]["folha_competencia_status"]
            | null
          descontos: number | null
          folha_colaborador_id: string | null
          pago: number | null
          proventos: number | null
          setor_nome: string | null
          status: Database["public"]["Enums"]["folha_item_status"] | null
          total: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "folha_colaboradores_colaborador_id_fkey"
            columns: ["colaborador_id"]
            isOneToOne: false
            referencedRelation: "colaboradores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "folha_colaboradores_colaborador_id_fkey"
            columns: ["colaborador_id"]
            isOneToOne: false
            referencedRelation: "colaboradores_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "folha_colaboradores_competencia_id_fkey"
            columns: ["competencia_id"]
            isOneToOne: false
            referencedRelation: "folha_competencias"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      _backup_csv_campo: { Args: { v: string }; Returns: string }
      _caixa_fechamento_recalcular: {
        Args: { p_data: string }
        Returns: undefined
      }
      _caixa_receitas_liquidas: {
        Args: { p_from: string; p_to: string }
        Returns: {
          cliente: string
          data_lancamento: string
          desconto: number
          grupo_receita: Database["public"]["Enums"]["grupo_receita"]
          lanc: number
          os: string
          os_ref: string
          receita_liquida: number
          taxas_total: number
          valor_bruto: number
          valor_final: number
        }[]
      }
      _contas_pagar_recalcular_status: {
        Args: { p_conta: string }
        Returns: undefined
      }
      _dias_operacionais: {
        Args: { p_from: string; p_to: string }
        Returns: number
      }
      _escalas_v4_equipe: { Args: { p_inicio: string }; Returns: Json }
      _escalas_v4_gerar: {
        Args: { p_ate: string; p_ator: string }
        Returns: Json
      }
      _escalas_v4_tipo: { Args: { p_inicio: string }; Returns: string }
      _escalas_verificar_anterior: {
        Args: { p_equipe: Json; p_regras: Json }
        Returns: Json
      }
      _estornos_linhas: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      _estornos_motivo_label: { Args: { p_codigo: string }; Returns: string }
      _estornos_total: {
        Args: { p_from: string; p_grupo?: string; p_to: string }
        Returns: number
      }
      _estornos_validar: {
        Args: {
          p_forma: string
          p_motivo: string
          p_obs: string
          p_valor: number
        }
        Returns: Json
      }
      _fin_conta_bloqueio_exclusao: {
        Args: { p_conta: string }
        Returns: string
      }
      _fin_contas_fixas_gerar: {
        Args: { p_competencia: string; p_responsavel: string }
        Returns: Json
      }
      _folha_comissoes_custo: {
        Args: { p_from: string; p_origem: string; p_to: string }
        Returns: number
      }
      _folha_grupo_comissao: {
        Args: { p_colaborador_id: string }
        Returns: string
      }
      _premio_apurar: { Args: { p_ator: string; p_mes: string }; Returns: Json }
      _premio_contagem: {
        Args: { p_mes: string; p_tecnico: string }
        Returns: Json
      }
      _premio_faixa: { Args: { p_qtd: number; p_regra: string }; Returns: Json }
      _receitas_linhas: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      _resumo_calcular: {
        Args: { p_fim: string; p_inicio: string }
        Returns: Json
      }
      _resumo_filtrar: { Args: { m: Json }; Returns: Json }
      _resumo_montar: {
        Args: { p_fim: string; p_inicio: string }
        Returns: Json
      }
      _resumo_narrativa_estruturada: { Args: { m: Json }; Returns: Json }
      _resumo_regras: { Args: Record<PropertyKey, never>; Returns: Json }
      _resumo_salvar: {
        Args: {
          p_fim: string
          p_inicio: string
          p_narrativa?: Json
          p_origem: string
          p_prioridades?: Json
          p_user: string
        }
        Returns: string
      }
      _ultimo_dia_util: { Args: { p_mes: string }; Returns: string }
      admin_auditoria: {
        Args: {
          p_action?: string
          p_busca?: string
          p_fim?: string
          p_inicio?: string
          p_limit?: number
          p_module?: string
          p_offset?: number
          p_user_id?: string
        }
        Returns: Json
      }
      admin_auditoria_filtros: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_backup_info: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_backup_status: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_cadastro_ativo: {
        Args: {
          p_ativo: boolean
          p_id: string
          p_motivo?: string
          p_tabela: string
        }
        Returns: Json
      }
      admin_cadastro_dependencias: {
        Args: { p_id: string; p_tabela: string }
        Returns: Json
      }
      admin_cadastro_salvar: {
        Args: { p_dados: Json; p_id?: string; p_tabela: string }
        Returns: Json
      }
      admin_config_salvar: {
        Args: { p_key: string; p_value: Json }
        Returns: Json
      }
      admin_convite_colaboradores: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_exportar: {
        Args: { p_dataset: string; p_fim?: string; p_inicio?: string }
        Returns: Json
      }
      admin_fechamentos_painel: { Args: { p_ano?: number }; Returns: Json }
      admin_niveis_desempenho_salvar: {
        Args: { p_niveis: Json }
        Returns: Json
      }
      admin_role_permissao: {
        Args: {
          p_action: Database["public"]["Enums"]["permission_action"]
          p_allowed: boolean
          p_module: string
          p_role: Database["public"]["Enums"]["app_role"]
        }
        Returns: Json
      }
      admin_tabela_permitida: { Args: { p_tabela: string }; Returns: boolean }
      admin_tecnico_atualizar: {
        Args: {
          p_especialidade?: string
          p_observacao?: string
          p_user_id: string
        }
        Returns: Json
      }
      admin_tecnicos_listar: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_usuario_perfis: {
        Args: { p_motivo?: string; p_roles: string[]; p_user_id: string }
        Returns: Json
      }
      admin_usuario_permissao: {
        Args: {
          p_action: string
          p_allowed: boolean
          p_module: string
          p_user_id: string
        }
        Returns: Json
      }
      admin_usuario_provisionar: {
        Args: {
          p_acao?: string
          p_colaborador_id?: string
          p_email: string
          p_nome: string
          p_role?: string
          p_user_id: string
        }
        Returns: Json
      }
      admin_usuario_status: {
        Args: {
          p_motivo?: string
          p_status: Database["public"]["Enums"]["usuario_status"]
          p_user_id: string
        }
        Returns: Json
      }
      admin_usuarios_listar: { Args: Record<PropertyKey, never>; Returns: Json }
      backup_automatico_status: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      backup_execucao_registrar: { Args: { p: Json }; Returns: string }
      backup_registrar: {
        Args: {
          p_data: string
          p_local: string
          p_observacao?: string
          p_status: string
          p_tipo: string
        }
        Returns: Json
      }
      backup_storage_pendentes: { Args: { p_limite?: number }; Returns: Json }
      backup_tabelas_exportar: {
        Args: { p_limite?: number; p_offset?: number; p_tabelas: string[] }
        Returns: Json
      }
      backup_tabelas_listar: { Args: Record<PropertyKey, never>; Returns: Json }
      boleto_compensacao_painel: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      boleto_compensacao_pedir: { Args: { p_ids: string[] }; Returns: Json }
      boleto_compensacao_responder: {
        Args: {
          p_conta_bancaria_id?: string
          p_conta_id: string
          p_data?: string
          p_motivo?: string
          p_resultado: string
          p_valor?: number
        }
        Returns: Json
      }
      caixa_agg: { Args: { p_from: string; p_to: string }; Returns: Json }
      caixa_atualizar_lancamento: {
        Args: {
          p_cliente?: string
          p_confirmar_duplicidade?: boolean
          p_data: string
          p_desconto?: number
          p_descricao?: string
          p_id: string
          p_observacao?: string
          p_os?: string
          p_pagamentos?: Json
          p_tecnico_id?: string
          p_tipo_receita_id?: string
          p_valor_bruto?: number
        }
        Returns: Json
      }
      caixa_cancelar_lancamento: {
        Args: { p_id: string; p_motivo: string }
        Returns: Json
      }
      caixa_classificar_receita: {
        Args: {
          p_grupo: Database["public"]["Enums"]["grupo_receita"]
          p_id: string
        }
        Returns: Json
      }
      caixa_conferencia_status: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      caixa_desempenho: {
        Args: { p_meses?: number; p_ref?: string }
        Returns: Json
      }
      caixa_estornar_lancamento: {
        Args: {
          p_forma_estorno?: string
          p_id: string
          p_motivo: string
          p_observacao?: string
        }
        Returns: Json
      }
      caixa_fechar: {
        Args: {
          p_data_referencia: string
          p_dinheiro_informado: number
          p_observacao?: string
        }
        Returns: Json
      }
      caixa_fisico_resumo: { Args: { p_data: string }; Returns: Json }
      caixa_indicadores: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      caixa_movimento_registrar: {
        Args: {
          p_data: string
          p_motivo: string
          p_observacao?: string
          p_tipo: Database["public"]["Enums"]["caixa_movimento_tipo"]
          p_valor: number
        }
        Returns: Json
      }
      caixa_origem_map: { Args: Record<PropertyKey, never>; Returns: Json }
      caixa_pagamentos_gravar: {
        Args: {
          p_data: string
          p_lancamento: string
          p_pagamentos: Json
          p_uid: string
        }
        Returns: Json
      }
      caixa_periodo_fechado: { Args: { p_data: string }; Returns: boolean }
      caixa_reabrir: {
        Args: { p_fechamento_id: string; p_motivo: string }
        Returns: Json
      }
      caixa_receitas_sem_classificacao: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      caixa_registrar_faturado: {
        Args: {
          p_boletos: Json
          p_cliente_cnpj_id: string
          p_confirmar_duplicidade?: boolean
          p_data: string
          p_data_emissao?: string
          p_desconto?: number
          p_desconto_autorizacao_id?: string
          p_descricao?: string
          p_nota_fiscal?: string
          p_observacao?: string
          p_os?: string
          p_responsavel_id?: string
          p_tecnico_id?: string
          p_tipo_receita_id: string
          p_valor_bruto: number
        }
        Returns: Json
      }
      caixa_registrar_lancamento: {
        Args: {
          p_cliente?: string
          p_confirmar_duplicidade?: boolean
          p_data: string
          p_desconto?: number
          p_desconto_autorizacao_id?: string
          p_descricao?: string
          p_observacao?: string
          p_os?: string
          p_pagamentos?: Json
          p_tecnico_id?: string
          p_tipo_receita_id?: string
          p_valor_bruto?: number
        }
        Returns: Json
      }
      caixa_registrar_venda: { Args: { p_venda: Json }; Returns: Json }
      clientes_cnpj_salvar: {
        Args: {
          p_cnpj: string
          p_contato?: string
          p_email?: string
          p_nome_fantasia?: string
          p_observacao?: string
          p_razao_social: string
          p_telefone?: string
        }
        Returns: Json
      }
      colaboradores_alterar_salario: {
        Args: {
          p_colaborador_id: string
          p_inicio_vigencia: string
          p_motivo: string
          p_valor: number
        }
        Returns: Json
      }
      colaboradores_alterar_status: {
        Args: {
          p_id: string
          p_motivo: string
          p_status: Database["public"]["Enums"]["colaborador_status"]
        }
        Returns: Json
      }
      colaboradores_atualizar: {
        Args: {
          p_cargo_id?: string
          p_data_admissao?: string
          p_email?: string
          p_id: string
          p_nome: string
          p_nome_exibicao?: string
          p_observacao?: string
          p_recebe_comissao_entrega?: boolean
          p_setor_id?: string
          p_telefone?: string
          p_tipo_vinculo?: string
        }
        Returns: Json
      }
      colaboradores_desligar: {
        Args: { p_data_desligamento: string; p_id: string; p_motivo: string }
        Returns: Json
      }
      colaboradores_registrar: {
        Args: {
          p_cargo_id?: string
          p_data_admissao?: string
          p_email?: string
          p_nome: string
          p_nome_exibicao?: string
          p_observacao?: string
          p_recebe_comissao_entrega?: boolean
          p_salario_base?: number
          p_setor_id?: string
          p_status?: Database["public"]["Enums"]["colaborador_status"]
          p_telefone?: string
          p_tipo_vinculo?: string
        }
        Returns: Json
      }
      coletas_agenda: {
        Args: { p_data?: string; p_motorista?: string }
        Returns: Json
      }
      coletas_agendar: {
        Args: { p_data?: string; p_id: string; p_motorista?: string }
        Returns: Json
      }
      coletas_assumir: { Args: { p_id: string }; Returns: undefined }
      coletas_atribuir: {
        Args: { p_id: string; p_motorista: string }
        Returns: undefined
      }
      coletas_atualizar: {
        Args: { p_dados: Json; p_id: string }
        Returns: undefined
      }
      coletas_buscar_cliente: { Args: { p_termo: string }; Returns: Json }
      coletas_cancelar: {
        Args: { p_id: string; p_motivo: string }
        Returns: undefined
      }
      coletas_concluir: {
        Args: { p_id: string; p_observacao?: string }
        Returns: undefined
      }
      coletas_cpf: { Args: { p_id: string }; Returns: string }
      coletas_criar: {
        Args: {
          p_canal_contato?: string
          p_horas?: number
          p_indicado_nome?: string
          p_indicado_telefone?: string
          p_nome: string
          p_observacao?: string
          p_origem_detalhe?: string
          p_origem_id?: string
          p_tipo: string
          p_whatsapp: string
        }
        Returns: Json
      }
      coletas_criar_entrega: {
        Args: { p_coleta_id: string; p_dados?: Json }
        Returns: string
      }
      coletas_duplicados: { Args: { p_whatsapp: string }; Returns: Json }
      coletas_excluir: {
        Args: { p_id: string; p_motivo: string }
        Returns: undefined
      }
      coletas_foto_registrar: {
        Args: { p_id: string; p_path: string }
        Returns: undefined
      }
      coletas_gerar_link: {
        Args: { p_horas?: number; p_id: string }
        Returns: Json
      }
      coletas_historico_listar: { Args: { p_id: string }; Returns: Json }
      coletas_lixeira: { Args: Record<PropertyKey, never>; Returns: Json }
      coletas_origem_definir: {
        Args: {
          p_canal?: string
          p_detalhe?: string
          p_id: string
          p_indicado_nome?: string
          p_indicado_telefone?: string
          p_motivo?: string
          p_origem_id: string
        }
        Returns: Json
      }
      coletas_pode: {
        Args: { _action: Database["public"]["Enums"]["permission_action"] }
        Returns: boolean
      }
      coletas_publico_abrir: { Args: { p_token: string }; Returns: Json }
      coletas_publico_enviar: {
        Args: { p_dados: Json; p_token: string }
        Returns: Json
      }
      coletas_relatorio_dia: { Args: { p_data: string }; Returns: Json }
      coletas_relatorio_periodo: {
        Args: { p_fim: string; p_ini: string }
        Returns: Json
      }
      coletas_restaurar: { Args: { p_id: string }; Returns: undefined }
      coletas_status: {
        Args: { p_id: string; p_motivo?: string; p_status: string }
        Returns: Json
      }
      coletas_whatsapp_aberto: { Args: { p_id: string }; Returns: Json }
      comissao_entrega_colaboradores: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      comissao_entrega_conferir: {
        Args: {
          p_anexo?: string
          p_aprovar: boolean
          p_forma?: string
          p_ids: string[]
          p_obs?: string
        }
        Returns: Json
      }
      comissao_entrega_config: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      comissao_entrega_entregadores: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      comissao_entrega_flag_colaborador: {
        Args: { p_colaborador_id: string; p_habilitado: boolean }
        Returns: Json
      }
      comissao_entrega_listar: {
        Args: {
          p_entregador_id?: string
          p_fim?: string
          p_inicio?: string
          p_os?: string
          p_status?: Database["public"]["Enums"]["comissao_entrega_status"]
          p_tipo?: Database["public"]["Enums"]["comissao_entrega_tipo"]
        }
        Returns: Json
      }
      comissao_entrega_relatorio: {
        Args: {
          p_entregador_id?: string
          p_fim?: string
          p_inicio?: string
          p_status?: Database["public"]["Enums"]["comissao_entrega_status"]
          p_tipo?: Database["public"]["Enums"]["comissao_entrega_tipo"]
        }
        Returns: Json
      }
      comissao_entrega_remover: {
        Args: { p_lancamento_id: string; p_motivo?: string }
        Returns: Json
      }
      comissao_entrega_salvar: {
        Args: {
          p_avaliacao_confirmada?: boolean
          p_avaliacao_observacao?: string
          p_confirmar_duplicidade?: boolean
          p_entregador_id: string
          p_lancamento_id: string
          p_tipo: Database["public"]["Enums"]["comissao_entrega_tipo"]
        }
        Returns: Json
      }
      comissao_entrega_status_alterar: {
        Args: { p_acao: string; p_id: string; p_motivo?: string }
        Returns: Json
      }
      comissoes_ajustar: {
        Args: {
          p_id: string
          p_motivo: string
          p_tipo: Database["public"]["Enums"]["comissao_ajuste_tipo"]
          p_valor: number
        }
        Returns: Json
      }
      comissoes_aprovar: { Args: { p_id: string }; Returns: Json }
      comissoes_cancelar: {
        Args: { p_id: string; p_motivo: string }
        Returns: Json
      }
      comissoes_conferir: { Args: { p_id: string }; Returns: Json }
      comissoes_definir_mao_obra: {
        Args: { p_id: string; p_justificativa: string; p_valor: number }
        Returns: Json
      }
      comissoes_devolver: {
        Args: { p_id: string; p_motivo: string }
        Returns: Json
      }
      comissoes_gerar: { Args: { p_from: string; p_to: string }; Returns: Json }
      comissoes_indicadores: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      comissoes_pagar: {
        Args: {
          p_comissao_ids: string[]
          p_data?: string
          p_forma_pagamento_id?: string
          p_observacao?: string
          p_tecnico_id: string
        }
        Returns: Json
      }
      comissoes_por_tecnico: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      comissoes_recalcular: {
        Args: { p_id: string; p_motivo: string }
        Returns: Json
      }
      comissoes_simular_recalculo: { Args: { p_id: string }; Returns: Json }
      contas_pagar_atualizar: {
        Args: {
          p_categoria_id?: string
          p_centro_custo_id?: string
          p_competencia?: string
          p_descricao?: string
          p_forma_pagamento_id?: string
          p_fornecedor_id?: string
          p_id: string
          p_justificativa?: string
          p_observacao?: string
          p_subcategoria_id?: string
          p_valor_original?: number
          p_vencimento?: string
        }
        Returns: Json
      }
      contas_pagar_cancelar: {
        Args: { p_id: string; p_motivo: string }
        Returns: Json
      }
      contas_pagar_estornar_pagamento: {
        Args: { p_motivo: string; p_pagamento_id: string }
        Returns: Json
      }
      contas_pagar_pagar: {
        Args: {
          p_comprovante_path?: string
          p_conta_id: string
          p_data_pagamento?: string
          p_forma_pagamento_id?: string
          p_observacao?: string
          p_valor?: number
        }
        Returns: Json
      }
      contas_pagar_registrar: {
        Args: {
          p_categoria_id?: string
          p_centro_custo_id?: string
          p_competencia?: string
          p_data_emissao?: string
          p_descricao: string
          p_forma_pagamento_id?: string
          p_fornecedor_id?: string
          p_intervalo_dias?: number
          p_observacao?: string
          p_parcelas?: number
          p_recorrente?: boolean
          p_subcategoria_id?: string
          p_valor?: number
          p_vencimento?: string
        }
        Returns: Json
      }
      contas_receber_atualizar: {
        Args: {
          p_cliente?: string
          p_competencia?: string
          p_descricao?: string
          p_id: string
          p_justificativa?: string
          p_observacao?: string
          p_origem?: string
          p_os?: string
          p_valor_original?: number
          p_vencimento?: string
        }
        Returns: Json
      }
      contas_receber_cancelar: {
        Args: { p_id: string; p_motivo: string }
        Returns: Json
      }
      contas_receber_estornar_recebimento: {
        Args: { p_motivo: string; p_recebimento_id: string }
        Returns: Json
      }
      contas_receber_receber: {
        Args: {
          p_conta_id: string
          p_data_recebimento?: string
          p_forma_pagamento_id?: string
          p_observacao?: string
          p_referencia?: string
          p_valor?: number
        }
        Returns: Json
      }
      contas_receber_registrar: {
        Args: {
          p_cliente: string
          p_competencia?: string
          p_data_emissao?: string
          p_descricao: string
          p_intervalo_dias?: number
          p_observacao?: string
          p_origem?: string
          p_os?: string
          p_parcelas?: number
          p_valor?: number
          p_vencimento?: string
        }
        Returns: Json
      }
      cr_alterar_vencimento: {
        Args: { p_conta_id: string; p_motivo: string; p_vencimento: string }
        Returns: Json
      }
      cr_boletos_painel: { Args: Record<PropertyKey, never>; Returns: Json }
      custos_atualizar: {
        Args: {
          p_categoria_id?: string
          p_compatibilidade?: string
          p_custo_unitario?: number
          p_data: string
          p_descricao: string
          p_fornecedor_id?: string
          p_id: string
          p_marca?: string
          p_modelo?: string
          p_observacao?: string
          p_os: string
          p_quantidade?: number
          p_tecnico_id?: string
          p_tipo_custo_id: string
        }
        Returns: Json
      }
      custos_cancelar: {
        Args: { p_id: string; p_motivo: string }
        Returns: Json
      }
      custos_confirmar: { Args: { p_id: string }; Returns: Json }
      custos_devolver: {
        Args: {
          p_id: string
          p_motivo: string
          p_quantidade: number
          p_valor: number
        }
        Returns: Json
      }
      custos_indicadores: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      custos_por_os: { Args: { p_from: string; p_to: string }; Returns: Json }
      custos_registrar: {
        Args: {
          p_categoria_id?: string
          p_compatibilidade?: string
          p_custo_unitario?: number
          p_data: string
          p_descricao: string
          p_fornecedor_id?: string
          p_marca?: string
          p_modelo?: string
          p_observacao?: string
          p_os: string
          p_quantidade?: number
          p_tecnico_id?: string
          p_tipo_custo_id: string
        }
        Returns: Json
      }
      desconto_decidir: {
        Args: { p_aprovar: boolean; p_comentario?: string; p_id: string }
        Returns: Json
      }
      desconto_limite: { Args: { _user_id: string }; Returns: number }
      desconto_solicitar: {
        Args: {
          p_cliente: string
          p_motivo: string
          p_os: string
          p_valor_desconto: number
          p_valor_original: number
        }
        Returns: Json
      }
      descontos_indicadores: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      despesas_atualizar: {
        Args: {
          p_categoria_id?: string
          p_centro_custo_id?: string
          p_competencia?: string
          p_descricao?: string
          p_fornecedor_id?: string
          p_id: string
          p_justificativa?: string
          p_observacao?: string
          p_recorrente?: boolean
          p_subcategoria_id?: string
          p_valor?: number
          p_vencimento?: string
        }
        Returns: Json
      }
      despesas_cancelar: {
        Args: { p_id: string; p_motivo: string }
        Returns: Json
      }
      despesas_registrar: {
        Args: {
          p_categoria_id?: string
          p_centro_custo_id?: string
          p_competencia?: string
          p_comprovante_path?: string
          p_data_lancamento?: string
          p_data_pagamento?: string
          p_descricao: string
          p_forma_pagamento_id?: string
          p_fornecedor_id?: string
          p_observacao?: string
          p_paga?: boolean
          p_recorrente?: boolean
          p_subcategoria_id?: string
          p_valor?: number
          p_vencimento?: string
        }
        Returns: Json
      }
      dre_gerencial: { Args: { p_from: string; p_to: string }; Returns: Json }
      equipe_externa_painel: { Args: Record<PropertyKey, never>; Returns: Json }
      equipe_externa_tv: { Args: Record<PropertyKey, never>; Returns: Json }
      escalas_acessos: { Args: Record<PropertyKey, never>; Returns: Json }
      escalas_gravar: {
        Args: {
          p_acao: string
          p_confirmado?: boolean
          p_equipe?: Json
          p_inicio: string
          p_regras?: Json
          p_revisao?: number
        }
        Returns: Json
      }
      escalas_ler: {
        Args: { p_inicio: string; p_minha?: boolean }
        Returns: Json
      }
      escalas_publicar_confirmado: {
        Args: { p_inicio: string; p_justificativa: string; p_revisao: number }
        Returns: Json
      }
      escalas_salvar_rascunho: {
        Args: { p_equipe: Json; p_inicio: string; p_revisao?: number }
        Returns: Json
      }
      escalas_v4_gerar: { Args: { p_ate?: string }; Returns: Json }
      escalas_v4_painel: { Args: Record<PropertyKey, never>; Returns: Json }
      escalas_v4_rolagem: { Args: Record<PropertyKey, never>; Returns: Json }
      escalas_verificar: {
        Args: { p_equipe: Json; p_regras: Json }
        Returns: Json
      }
      estoque_baixar: {
        Args: {
          p_item_id: string
          p_motivo: string
          p_observacao?: string
          p_os?: string
          p_quantidade: number
          p_reserva_id?: string
          p_tecnico_id?: string
        }
        Returns: Json
      }
      estoque_buscar: {
        Args: {
          p_busca?: string
          p_disponibilidade?: string
          p_limit?: number
          p_localizacao_id?: string
          p_marca_id?: string
          p_offset?: number
          p_polegada?: string
          p_tipo?: string
        }
        Returns: Json
      }
      estoque_duplicidade: {
        Args: {
          p_codigo_placa?: string
          p_id?: string
          p_marca_id: string
          p_modelo?: string
          p_polegada?: string
          p_tipo: string
        }
        Returns: Json
      }
      estoque_entrada: {
        Args: {
          p_item_id: string
          p_motivo?: string
          p_observacao?: string
          p_quantidade: number
        }
        Returns: Json
      }
      estoque_gaveta_detalhe: { Args: { p_id: string }; Returns: Json }
      estoque_gavetas_painel: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      estoque_inventario_gaveta: {
        Args: { p_localizacao_id: string }
        Returns: Json
      }
      estoque_inventario_inicial: {
        Args: {
          p_confirmar?: boolean
          p_esperado: Json
          p_itens: Json
          p_lote: string
        }
        Returns: Json
      }
      estoque_inventario_registrar: {
        Args: {
          p_contagens: Json
          p_localizacao_id: string
          p_observacao?: string
        }
        Returns: Json
      }
      estoque_item_historico: { Args: { p_item_id: string }; Returns: Json }
      estoque_item_salvar: {
        Args: { p_compatibilidades?: string[]; p_dados: Json; p_id?: string }
        Returns: Json
      }
      estoque_localizacao_salvar: {
        Args: {
          p_ativo?: boolean
          p_descricao?: string
          p_grupo: string
          p_id?: string
          p_numero: number
        }
        Returns: Json
      }
      estoque_marca_salvar: {
        Args: { p_ativo?: boolean; p_id?: string; p_nome: string }
        Returns: Json
      }
      estoque_movimento_estornar: {
        Args: { p_id: string; p_motivo: string; p_restaurar_reserva?: boolean }
        Returns: Json
      }
      estoque_movimentos_listar: {
        Args: {
          p_busca?: string
          p_familia?: string
          p_fim?: string
          p_inicio?: string
          p_limit?: number
          p_localizacao_id?: string
          p_marca_id?: string
          p_offset?: number
          p_os?: string
          p_responsavel_id?: string
          p_tecnico_id?: string
          p_tipo?: string
        }
        Returns: Json
      }
      estoque_norm: { Args: { p: string }; Returns: string }
      estoque_relatorio: {
        Args: {
          p_familia?: string
          p_fim?: string
          p_inicio?: string
          p_tipo?: string
        }
        Returns: Json
      }
      estoque_reposicao: { Args: { p_familia?: string }; Returns: Json }
      estoque_reserva_cancelar: {
        Args: { p_id: string; p_motivo?: string }
        Returns: Json
      }
      estoque_reserva_entregar: {
        Args: { p_id: string; p_observacao?: string; p_quantidade?: number }
        Returns: Json
      }
      estoque_reserva_liberar: {
        Args: { p_id: string; p_motivo: string }
        Returns: Json
      }
      estoque_reservar: {
        Args: {
          p_item_id: string
          p_observacao?: string
          p_os?: string
          p_quantidade: number
          p_solicitacao_id?: string
          p_tecnico_id?: string
        }
        Returns: Json
      }
      estoque_reservas_listar: { Args: { p_status?: string }; Returns: Json }
      estoque_resumo: { Args: Record<PropertyKey, never>; Returns: Json }
      estoque_solicitacao_cancelar: {
        Args: { p_id: string; p_motivo?: string }
        Returns: Json
      }
      estoque_solicitacao_rejeitar: {
        Args: { p_id: string; p_motivo: string }
        Returns: Json
      }
      estoque_solicitacoes_listar: {
        Args: { p_escopo?: string; p_status?: string }
        Returns: Json
      }
      estoque_solicitar: {
        Args: {
          p_item_id: string
          p_observacao?: string
          p_os: string
          p_quantidade: number
        }
        Returns: Json
      }
      estoque_transferir: {
        Args: {
          p_item_id: string
          p_localizacao_id: string
          p_observacao?: string
          p_quantidade: number
        }
        Returns: Json
      }
      estornos_atualizar: {
        Args: {
          p_data: string
          p_forma: string
          p_id: string
          p_motivo_codigo: string
          p_observacao?: string
          p_valor: number
        }
        Returns: Json
      }
      estornos_buscar_lancamento: {
        Args: { p_id?: string; p_termo?: string }
        Returns: Json
      }
      estornos_cancelar: {
        Args: { p_id: string; p_motivo: string }
        Returns: Json
      }
      estornos_historico: { Args: { p_id: string }; Returns: Json }
      estornos_listar: {
        Args: {
          p_from: string
          p_motivo?: string
          p_to: string
          p_vendedor?: string
        }
        Returns: Json
      }
      estornos_registrar: {
        Args: {
          p_data: string
          p_forma: string
          p_lancamento_id: string
          p_motivo_codigo: string
          p_observacao?: string
          p_registro_id: string
          p_valor: number
        }
        Returns: Json
      }
      expediente_atual: { Args: Record<PropertyKey, never>; Returns: Json }
      expediente_encerrar: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      expediente_iniciar: { Args: Record<PropertyKey, never>; Returns: Json }
      expediente_janela_valida: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      faturamento_por_linha: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      fin_categoria_natureza_salvar: {
        Args: {
          p_id: string
          p_natureza: Database["public"]["Enums"]["despesa_natureza"]
        }
        Returns: Json
      }
      fin_conferencia_especie: {
        Args: { p_fim: string; p_inicio: string }
        Returns: Json
      }
      fin_conferencia_indicadores: {
        Args: { p_fim: string; p_inicio: string }
        Returns: Json
      }
      fin_conferencias_listar: {
        Args: {
          p_conta?: string
          p_fim: string
          p_inicio: string
          p_status?: string
        }
        Returns: Json
      }
      fin_conferir: {
        Args: {
          p_data_credito?: string
          p_ids: string[]
          p_itens_conferidos?: string[]
          p_itens_divergentes?: string[]
          p_motivo?: string
          p_status: string
          p_valor_liquido?: number
        }
        Returns: Json
      }
      fin_conta_bancaria_salvar: {
        Args: {
          p_agencia: string
          p_ativo: boolean
          p_banco: string
          p_data_saldo: string
          p_id: string
          p_nome: string
          p_numero: string
          p_saldo_inicial: number
          p_tipo: string
        }
        Returns: Json
      }
      fin_conta_do_pagamento: {
        Args: { p_adquirente: string; p_forma: string }
        Returns: string
      }
      fin_conta_fixa_exclusao_previa: { Args: { p_id: string }; Returns: Json }
      fin_conta_fixa_salvar: {
        Args: {
          p_ativa: boolean
          p_categoria_id: string
          p_centro_custo_id: string
          p_conta_bancaria_id: string
          p_descricao: string
          p_dia_vencimento: number
          p_fim: string
          p_fornecedor_id: string
          p_id: string
          p_inicio: string
          p_subcategoria_id: string
          p_valor_previsto: number
        }
        Returns: Json
      }
      fin_contas_fixas_gerar: {
        Args: { p_competencia?: string }
        Returns: Json
      }
      fin_contas_fixas_gerar_agendado: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      fin_despesa_linha: { Args: { p_despesa: Json }; Returns: Json }
      fin_despesa_rapida: {
        Args: {
          p_categoria_id: string
          p_centro_custo_id: string
          p_comprovante_path: string
          p_conta_bancaria_id: string
          p_data: string
          p_descricao: string
          p_forma_pagamento_id: string
          p_fornecedor_id: string
          p_observacao: string
          p_os: string
          p_paga: boolean
          p_subcategoria_id: string
          p_tipo_custo_id: string
          p_valor: number
          p_vencimento: string
        }
        Returns: Json
      }
      fin_excluir_conta_fixa: {
        Args: { p_excluir_pendentes?: boolean; p_id: string; p_motivo: string }
        Returns: Json
      }
      fin_excluir_conta_pagar: {
        Args: { p_id: string; p_motivo: string }
        Returns: Json
      }
      fin_excluir_despesa: {
        Args: { p_id: string; p_motivo: string }
        Returns: Json
      }
      fin_forma_vincular_conta: {
        Args: { p_conta: string; p_forma: string }
        Returns: Json
      }
      fin_lancamento_travado: {
        Args: { p_lancamento: string }
        Returns: boolean
      }
      fin_natureza_reclassificar: {
        Args: {
          p_id: string
          p_motivo: string
          p_natureza: Database["public"]["Enums"]["despesa_natureza"]
          p_tipo: string
        }
        Returns: Json
      }
      financeiro_fluxo: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      financeiro_indicadores: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      folha_abrir_competencia:
        | {
            Args: { p_competencia: string; p_observacao: string }
            Returns: Json
          }
        | {
            Args: {
              p_competencia: string
              p_confirmar_sem_salario: boolean
              p_observacao: string
            }
            Returns: Json
          }
      folha_acesso: { Args: Record<PropertyKey, never>; Returns: boolean }
      folha_adiantamento_registrar: {
        Args: {
          p_colaborador_id: string
          p_competencia: string
          p_comprovante_path: string
          p_conta_bancaria_id: string
          p_data: string
          p_motivo: string
          p_valor: number
        }
        Returns: Json
      }
      folha_aprovar: { Args: { p_competencia_id: string }; Returns: Json }
      folha_cancelar_lancamento: {
        Args: { p_id: string; p_motivo: string }
        Returns: Json
      }
      folha_comissao_paga_registrar: {
        Args: {
          p_colaborador_id: string
          p_competencia: string
          p_comprovante_path: string
          p_conta_bancaria_id: string
          p_data_pagamento: string
          p_descricao: string
          p_forma_pagamento_id: string
          p_observacao: string
          p_registro_id: string
          p_valor: number
        }
        Returns: Json
      }
      folha_competencia_total: {
        Args: { p_competencia_id: string }
        Returns: number
      }
      folha_conferir_item: {
        Args: { p_colaborador_id: string; p_competencia_id: string }
        Returns: Json
      }
      folha_estornar_pagamento: {
        Args: { p_motivo: string; p_pagamento_id: string }
        Returns: Json
      }
      folha_fechar: { Args: { p_competencia_id: string }; Returns: Json }
      folha_historico_colaborador: {
        Args: { p_colaborador_id: string }
        Returns: Json
      }
      folha_importar_automaticos: {
        Args: { p_competencia_id: string }
        Returns: Json
      }
      folha_item_total: {
        Args: { p_colaborador_id: string; p_competencia_id: string }
        Returns: number
      }
      folha_lancar: {
        Args: {
          p_colaborador_id: string
          p_competencia_id: string
          p_descricao: string
          p_observacao: string
          p_tipo_lancamento_id: string
          p_valor: number
        }
        Returns: Json
      }
      folha_pagar_lote:
        | {
            Args: {
              p_colaborador_ids: string[]
              p_competencia_id: string
              p_data_pagamento: string
              p_forma_pagamento_id: string
              p_observacao: string
            }
            Returns: Json
          }
        | {
            Args: {
              p_colaborador_ids: string[]
              p_competencia_id: string
              p_comprovante_path: string
              p_conta_bancaria_id: string
              p_data_pagamento: string
              p_forma_pagamento_id: string
              p_observacao: string
            }
            Returns: Json
          }
      folha_painel_gerencial: { Args: { p_competencia: string }; Returns: Json }
      folha_reabrir: {
        Args: { p_competencia_id: string; p_motivo: string }
        Returns: Json
      }
      folha_registrar_pagamento:
        | {
            Args: {
              p_colaborador_id: string
              p_competencia_id: string
              p_comprovante_path: string
              p_data_pagamento: string
              p_forma_pagamento_id: string
              p_observacao: string
              p_valor: number
            }
            Returns: Json
          }
        | {
            Args: {
              p_colaborador_id: string
              p_competencia_id: string
              p_comprovante_path: string
              p_conta_bancaria_id: string
              p_data_pagamento: string
              p_forma_pagamento_id: string
              p_observacao: string
              p_valor: number
            }
            Returns: Json
          }
      folha_reimportar: { Args: { p_competencia_id: string }; Returns: Json }
      folha_resumo: { Args: { p_competencia_id: string }; Returns: Json }
      folha_salarios_pendentes: {
        Args: { p_competencia: string }
        Returns: Json
      }
      forma_pagamento_taxa: {
        Args: { p_forma_id: string; p_parcelas?: number }
        Returns: number
      }
      governanca_config: { Args: Record<PropertyKey, never>; Returns: Json }
      has_permission: {
        Args: {
          _action: Database["public"]["Enums"]["permission_action"]
          _module: string
          _user_id: string
        }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      integracao_financeiro_hml_ler: {
        Args: {
          p_fim: string
          p_inicio: string
          p_limite?: number
          p_offset?: number
          p_recurso: string
        }
        Returns: Json
      }
      localizacao_registrar: {
        Args: {
          p_bairro?: string
          p_lat: number
          p_lng: number
          p_precisao?: number
        }
        Returns: Json
      }
      localizacoes_expurgar: { Args: { p_dias?: number }; Returns: number }
      meta_linha_salvar: { Args: { p_meta: Json }; Returns: Json }
      metas_classificar_projecao: {
        Args: { p_percentual: number }
        Returns: string
      }
      metas_config_atualizar: {
        Args: { p_acima: number; p_atencao: number; p_no_ritmo: number }
        Returns: Json
      }
      metas_empresa_alterar_status: {
        Args: { p_id: string; p_motivo?: string; p_status: string }
        Returns: Json
      }
      metas_empresa_atualizar: {
        Args: {
          p_data_fim: string
          p_data_inicio: string
          p_id: string
          p_nome: string
          p_observacao?: string
          p_periodo_tipo: string
          p_principal: boolean
          p_tipo: string
          p_valor_alvo: number
        }
        Returns: Json
      }
      metas_empresa_detalhe: {
        Args: {
          m: Omit<
            Database["public"]["Tables"]["metas_empresa"]["Row"],
            Database["public"]["Tables"]["metas_empresa"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      metas_empresa_registrar: {
        Args: {
          p_data_fim: string
          p_data_inicio: string
          p_nome: string
          p_observacao?: string
          p_periodo_tipo: string
          p_principal?: boolean
          p_tipo: string
          p_valor_alvo: number
        }
        Returns: Json
      }
      metas_evolucao: { Args: { p_from: string; p_to: string }; Returns: Json }
      metas_historico: { Args: Record<PropertyKey, never>; Returns: Json }
      metas_indicadores_periodo: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      metas_painel: { Args: { p_from: string; p_to: string }; Returns: Json }
      metas_por_linha: { Args: { p_ref?: string }; Returns: Json }
      metas_principal_resumo: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      metas_realizado: {
        Args: { p_fim: string; p_inicio: string; p_tipo: string }
        Returns: number
      }
      metas_tecnico_alterar_status: {
        Args: { p_id: string; p_status: string }
        Returns: Json
      }
      metas_tecnico_painel: {
        Args: { p_from: string; p_tecnico_id: string; p_to: string }
        Returns: Json
      }
      metas_tecnico_salvar: {
        Args: {
          p_fim: string
          p_id: string
          p_inicio: string
          p_periodo_tipo: string
          p_quantidade_meta?: number
          p_tecnico_id: string
          p_tipo_meta: string
          p_valor_meta?: number
        }
        Returns: Json
      }
      metas_tecnicos_desempenho: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      modo_tv_config_salvar: { Args: { p_config: Json }; Returns: Json }
      modo_tv_indicadores: { Args: { p_ref?: string }; Returns: Json }
      norm_nome_cliente: { Args: { _v: string }; Returns: string }
      normalizar_marca: { Args: { _marca: string }; Returns: string }
      operacional_alertas: { Args: Record<PropertyKey, never>; Returns: Json }
      operacional_alterar_tecnico: {
        Args: { p_motivo: string; p_producao_id: string; p_tecnico_id: string }
        Returns: Json
      }
      operacional_comissoes_liberar: {
        Args: { p_ids: string[] }
        Returns: Json
      }
      operacional_dashboard: { Args: Record<PropertyKey, never>; Returns: Json }
      operacional_entradas_registrar: {
        Args: { p_fonte?: string; p_quantidade: number; p_ref: string }
        Returns: Json
      }
      operacional_entregas_periodo: {
        Args: { p_fim: string; p_ini: string }
        Returns: number
      }
      operacional_fechar_semana: { Args: { p_ref?: string }; Returns: Json }
      operacional_historico: { Args: { p_semanas?: number }; Returns: Json }
      operacional_pendencia_remover: { Args: { p_id: string }; Returns: Json }
      operacional_pendencia_salvar: {
        Args: {
          p_cliente?: string
          p_data_entrada?: string
          p_id?: string
          p_marca?: string
          p_modelo?: string
          p_motivo_id: string
          p_observacao?: string
          p_os: string
          p_polegadas?: number
          p_ref: string
          p_tecnico_id?: string
        }
        Returns: Json
      }
      operacional_pode: {
        Args: { _action: Database["public"]["Enums"]["permission_action"] }
        Returns: boolean
      }
      operacional_por_tecnico: {
        Args: { p_fim: string; p_ini: string }
        Returns: Json
      }
      operacional_reabrir_semana: {
        Args: { p_motivo: string; p_ref: string }
        Returns: Json
      }
      operacional_relatorio_semana: { Args: { p_ref?: string }; Returns: Json }
      operacional_semana: { Args: { p_ref?: string }; Returns: Json }
      operacional_semana_inicio: { Args: { p_ref: string }; Returns: string }
      origens_listar: { Args: Record<PropertyKey, never>; Returns: Json }
      pecas_compra_cancelar: {
        Args: { p_id: string; p_motivo: string }
        Returns: Json
      }
      pecas_compra_registrar: {
        Args: {
          p_categoria_id: string
          p_data: string
          p_descricao?: string
          p_observacao?: string
          p_os: string
          p_quantidade?: number
          p_registro_id: string
          p_valor_unitario: number
        }
        Returns: Json
      }
      pecas_compras_listar: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      premio_desconto_lancar: {
        Args: { p_comissao_id: string; p_motivo: string; p_valor: number }
        Returns: Json
      }
      premio_desempenho_apurar: { Args: { p_mes: string }; Returns: Json }
      premio_desempenho_painel: {
        Args: { p_mes?: string; p_tecnico_id?: string }
        Returns: Json
      }
      premio_desempenho_rolagem: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      premio_regra_salvar: {
        Args: {
          p_ativo?: boolean
          p_faixas: Json
          p_fim: string
          p_inicio: string
          p_observacao?: string
          p_regra_id: string
          p_tecnico_id: string
        }
        Returns: Json
      }
      producao_atualizar: {
        Args: {
          p_cliente: string
          p_data_execucao: string
          p_defeito_relatado: string
          p_diagnostico: string
          p_enviar?: boolean
          p_id: string
          p_marca_tv: string
          p_modelo_tv: string
          p_observacao: string
          p_pecas_descricao: string
          p_polegadas: number
          p_servico_executado: string
          p_tipo_servico_id: string
          p_valor_mao_obra: number
          p_valor_servico: number
        }
        Returns: Json
      }
      producao_cancelar: {
        Args: { p_id: string; p_motivo: string }
        Returns: Json
      }
      producao_enviar: { Args: { p_id: string }; Returns: Json }
      producao_fila_indicadores: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      producao_marcar_garantia: {
        Args: { p_garantia: boolean; p_id: string; p_motivo?: string }
        Returns: Json
      }
      producao_meus_indicadores: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      producao_ranking: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      producao_registrar: {
        Args: {
          p_cliente: string
          p_confirmar_duplicidade?: boolean
          p_data_execucao: string
          p_defeito_relatado: string
          p_diagnostico: string
          p_enviar?: boolean
          p_marca_tv: string
          p_modelo_tv: string
          p_observacao: string
          p_os: string
          p_pecas_descricao: string
          p_polegadas: number
          p_servico_executado: string
          p_tipo_servico_id: string
          p_valor_mao_obra: number
          p_valor_servico: number
        }
        Returns: Json
      }
      producao_rejeitar: {
        Args: { p_id: string; p_motivo: string }
        Returns: Json
      }
      producao_relatorio: {
        Args: { p_from: string; p_tecnico_id?: string; p_to: string }
        Returns: Json
      }
      producao_solicitar_correcao: {
        Args: { p_comentario: string; p_id: string }
        Returns: Json
      }
      producao_validar: {
        Args: { p_id: string; p_observacao?: string }
        Returns: Json
      }
      rate_limit_ok: {
        Args: {
          p_acao: string
          p_chave: string
          p_janela: string
          p_max: number
        }
        Returns: boolean
      }
      receita_descricao_alerta: {
        Args: {
          p_descricao: string
          p_grupo: Database["public"]["Enums"]["grupo_receita"]
        }
        Returns: string
      }
      reference_module_access: {
        Args: { p_modules: string[] }
        Returns: boolean
      }
      registrar_auditoria: {
        Args: { p_action: string; p_module: string; p_new?: Json; p_old?: Json }
        Returns: undefined
      }
      rel_origens: { Args: { p_fim: string; p_ini: string }; Returns: Json }
      relatorios_custos_por_os: {
        Args: { p_from: string; p_to: string }
        Returns: {
          custo: number
          os: string
        }[]
      }
      relatorios_faturamento: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      relatorios_planejamento: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      relatorios_producao: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      relatorios_rentabilidade: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      relatorios_snapshot_gerar: {
        Args: { p_competencia: string }
        Returns: Json
      }
      relatorios_tecnicos: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      resumo_agenda_status: { Args: Record<PropertyKey, never>; Returns: Json }
      resumo_agendar: { Args: Record<PropertyKey, never>; Returns: undefined }
      resumo_config_salvar: {
        Args: { p_destinatarios: string[]; p_dia: number; p_hora: number }
        Returns: undefined
      }
      resumo_corte: { Args: { p_ref?: string }; Returns: string }
      resumo_detalhe: {
        Args: { p_fim: string; p_indicador: string; p_inicio: string }
        Returns: Json
      }
      resumo_gerar: {
        Args: {
          p_fim: string
          p_inicio: string
          p_narrativa?: Json
          p_prioridades?: Json
        }
        Returns: string
      }
      resumo_gerar_agendado: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      resumo_obter: { Args: { p_id: string }; Returns: Json }
      resumo_periodos: { Args: Record<PropertyKey, never>; Returns: Json }
      resumo_previa: {
        Args: { p_fim: string; p_inicio: string }
        Returns: Json
      }
      resumo_revisar: {
        Args: { p_id: string; p_prioridades: Json }
        Returns: undefined
      }
      seguranca_eventos_listar: {
        Args: { p_dias?: number; p_limite?: number; p_tipo?: string }
        Returns: {
          created_at: string
          detalhes: Json
          email: string
          id: string
          modulo: string
          rota: string
          tipo: string
          user_id: string
        }[]
      }
      seguranca_registrar_evento: {
        Args: {
          p_detalhes?: Json
          p_email?: string
          p_modulo?: string
          p_rota?: string
          p_tipo: string
        }
        Returns: undefined
      }
      taxa_recebimento_resolver: {
        Args: {
          p_adquirente: string
          p_canal: string
          p_data: string
          p_meio: string
          p_parcelas: number
        }
        Returns: Json
      }
      terceirizados_lote_cancelar: {
        Args: { p_id: string; p_motivo: string }
        Returns: Json
      }
      terceirizados_lote_confirmar: {
        Args: {
          p_competencia: string
          p_descricao?: string
          p_duplicidades?: Json
          p_idempotency_key: string
          p_itens: Json
          p_origem_lote?: string
          p_prestador_id: string
          p_teste?: boolean
          p_total_esperado?: number
        }
        Returns: Json
      }
      terceirizados_lote_detalhe: { Args: { p_id: string }; Returns: Json }
      terceirizados_lote_devolver: {
        Args: { p_id: string; p_motivo: string }
        Returns: Json
      }
      terceirizados_lote_historico: { Args: { p_id: string }; Returns: Json }
      terceirizados_lote_liberar: {
        Args: { p_id: string; p_vencimento?: string }
        Returns: Json
      }
      terceirizados_lote_validar: {
        Args: {
          p_competencia: string
          p_itens: Json
          p_prestador_id: string
          p_total_esperado?: number
        }
        Returns: Json
      }
      terceirizados_lotes_listar: {
        Args: {
          p_competencia?: string
          p_fim?: string
          p_inicio?: string
          p_prestador_id?: string
          p_status?: string
        }
        Returns: Json
      }
      terceirizados_pode: { Args: { _action: string }; Returns: boolean }
      terceirizados_status_financeiro: {
        Args: {
          _lote: Omit<
            Database["public"]["Tables"]["terceirizados_lotes"]["Row"],
            Database["public"]["Tables"]["terceirizados_lotes"]["ComputedFields"]
          >
        }
        Returns: string
      }
      tributos_salvar: {
        Args: {
          p_base: number
          p_competencia: string
          p_id: string
          p_metodo: Database["public"]["Enums"]["tributo_metodo"]
          p_observacao: string
          p_percentual: number
          p_tipo: string
          p_valor: number
        }
        Returns: Json
      }
      tributos_status: {
        Args: {
          p_id: string
          p_motivo?: string
          p_status: Database["public"]["Enums"]["tributo_status"]
        }
        Returns: Json
      }
      usuario_ativo: { Args: { _user_id: string }; Returns: boolean }
      usuarios_basicos: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          full_name: string
          id: string
          roles: string[]
        }[]
      }
    }
    Enums: {
      adiantamento_status: "pendente" | "descontado" | "cancelado"
      app_role:
        | "administrador"
        | "adm_financeiro"
        | "vendedor"
        | "tecnico"
        | "tv_display"
        | "adm_operacional"
        | "motorista"
      avaliacao_conferencia_status:
        | "sem_avaliacao"
        | "aguardando"
        | "validada"
        | "nao_validada"
      caixa_fechamento_status: "fechado" | "reaberto"
      caixa_lancamento_status: "ativo" | "cancelado" | "estornado"
      caixa_movimento_tipo: "saldo_inicial" | "suprimento" | "sangria"
      colaborador_status: "ativo" | "ferias" | "afastado" | "desligado"
      comissao_ajuste_tipo:
        | "bonus"
        | "acrescimo"
        | "desconto"
        | "correcao"
        | "compensacao"
      comissao_entrega_status:
        | "gerada"
        | "pendente_validacao"
        | "validada"
        | "paga"
        | "cancelada"
      comissao_entrega_tipo: "entrega" | "entrega_avaliacao"
      comissao_status:
        | "gerada"
        | "pendente_conferencia"
        | "conferida"
        | "aprovada"
        | "paga"
        | "cancelada"
        | "pendente_configuracao"
        | "devolvida"
      comissao_tipo_regra:
        | "percentual_mao_obra"
        | "percentual_receita"
        | "fixo_os"
        | "fixo_servico"
        | "personalizada"
      conta_pagar_status:
        | "pendente"
        | "parcialmente_pago"
        | "pago"
        | "cancelado"
      conta_receber_status:
        | "pendente"
        | "parcialmente_recebido"
        | "recebido"
        | "cancelado"
      custo_os_status: "registrado" | "confirmado" | "cancelado" | "estornado"
      desconto_autorizacao_status: "pendente" | "aprovado" | "rejeitado"
      despesa_natureza: "fixa" | "variavel"
      despesa_status: "pendente" | "paga" | "cancelada"
      folha_competencia_status:
        | "aberta"
        | "em_conferencia"
        | "aprovada"
        | "paga"
        | "fechada"
      folha_item_status:
        | "pendente"
        | "conferido"
        | "aprovado"
        | "parcialmente_pago"
        | "pago"
      folha_natureza: "provento" | "desconto"
      grupo_receita: "servicos" | "acessorios" | "venda_tv"
      meta_status: "planejada" | "ativa" | "concluida" | "cancelada"
      permission_action:
        | "visualizar"
        | "criar"
        | "editar"
        | "aprovar"
        | "pagar"
        | "cancelar"
        | "exportar"
        | "administrar"
        | "estornar"
        | "fechar"
        | "reabrir"
        | "receber"
        | "configurar"
        | "desativar"
        | "visualizar_propria"
        | "editar_propria"
        | "enviar_validacao"
        | "validar"
        | "rejeitar"
        | "visualizar_todos"
        | "relatorios"
        | "configurar_metas"
        | "encerrar"
        | "visualizar_ranking"
        | "configurar_indicadores"
        | "atribuir"
        | "assumir"
        | "concluir"
        | "ver_dados_sensiveis"
        | "excluir"
        | "excluir_concluida"
        | "restaurar"
        | "localizacao_ativar"
        | "localizacao_visualizar"
        | "localizacao_historico"
        | "movimentar"
        | "reservar"
        | "solicitar"
        | "liberar_reserva"
        | "entregar_reserva"
      producao_status:
        | "rascunho"
        | "enviado_validacao"
        | "validado"
        | "rejeitado"
        | "correcao_solicitada"
        | "cancelado"
      terceirizado_lote_status:
        | "rascunho"
        | "em_validacao"
        | "aguardando_confirmacao"
        | "confirmado"
        | "liberado_financeiro"
        | "parcialmente_pago"
        | "pago"
        | "cancelado"
      tributo_metodo: "manual" | "percentual"
      tributo_status: "previsto" | "confirmado" | "pago" | "cancelado"
      usuario_status: "ativo" | "inativo" | "bloqueado"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      adiantamento_status: ["pendente", "descontado", "cancelado"],
      app_role: [
        "administrador",
        "adm_financeiro",
        "vendedor",
        "tecnico",
        "tv_display",
        "adm_operacional",
        "motorista",
      ],
      avaliacao_conferencia_status: [
        "sem_avaliacao",
        "aguardando",
        "validada",
        "nao_validada",
      ],
      caixa_fechamento_status: ["fechado", "reaberto"],
      caixa_lancamento_status: ["ativo", "cancelado", "estornado"],
      caixa_movimento_tipo: ["saldo_inicial", "suprimento", "sangria"],
      colaborador_status: ["ativo", "ferias", "afastado", "desligado"],
      comissao_ajuste_tipo: [
        "bonus",
        "acrescimo",
        "desconto",
        "correcao",
        "compensacao",
      ],
      comissao_entrega_status: [
        "gerada",
        "pendente_validacao",
        "validada",
        "paga",
        "cancelada",
      ],
      comissao_entrega_tipo: ["entrega", "entrega_avaliacao"],
      comissao_status: [
        "gerada",
        "pendente_conferencia",
        "conferida",
        "aprovada",
        "paga",
        "cancelada",
        "pendente_configuracao",
        "devolvida",
      ],
      comissao_tipo_regra: [
        "percentual_mao_obra",
        "percentual_receita",
        "fixo_os",
        "fixo_servico",
        "personalizada",
      ],
      conta_pagar_status: [
        "pendente",
        "parcialmente_pago",
        "pago",
        "cancelado",
      ],
      conta_receber_status: [
        "pendente",
        "parcialmente_recebido",
        "recebido",
        "cancelado",
      ],
      custo_os_status: ["registrado", "confirmado", "cancelado", "estornado"],
      desconto_autorizacao_status: ["pendente", "aprovado", "rejeitado"],
      despesa_natureza: ["fixa", "variavel"],
      despesa_status: ["pendente", "paga", "cancelada"],
      folha_competencia_status: [
        "aberta",
        "em_conferencia",
        "aprovada",
        "paga",
        "fechada",
      ],
      folha_item_status: [
        "pendente",
        "conferido",
        "aprovado",
        "parcialmente_pago",
        "pago",
      ],
      folha_natureza: ["provento", "desconto"],
      grupo_receita: ["servicos", "acessorios", "venda_tv"],
      meta_status: ["planejada", "ativa", "concluida", "cancelada"],
      permission_action: [
        "visualizar",
        "criar",
        "editar",
        "aprovar",
        "pagar",
        "cancelar",
        "exportar",
        "administrar",
        "estornar",
        "fechar",
        "reabrir",
        "receber",
        "configurar",
        "desativar",
        "visualizar_propria",
        "editar_propria",
        "enviar_validacao",
        "validar",
        "rejeitar",
        "visualizar_todos",
        "relatorios",
        "configurar_metas",
        "encerrar",
        "visualizar_ranking",
        "configurar_indicadores",
        "atribuir",
        "assumir",
        "concluir",
        "ver_dados_sensiveis",
        "excluir",
        "excluir_concluida",
        "restaurar",
        "localizacao_ativar",
        "localizacao_visualizar",
        "localizacao_historico",
        "movimentar",
        "reservar",
        "solicitar",
        "liberar_reserva",
        "entregar_reserva",
      ],
      producao_status: [
        "rascunho",
        "enviado_validacao",
        "validado",
        "rejeitado",
        "correcao_solicitada",
        "cancelado",
      ],
      terceirizado_lote_status: [
        "rascunho",
        "em_validacao",
        "aguardando_confirmacao",
        "confirmado",
        "liberado_financeiro",
        "parcialmente_pago",
        "pago",
        "cancelado",
      ],
      tributo_metodo: ["manual", "percentual"],
      tributo_status: ["previsto", "confirmado", "pago", "cancelado"],
      usuario_status: ["ativo", "inativo", "bloqueado"],
    },
  },
} as const
