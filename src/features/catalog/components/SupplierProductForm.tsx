import type { SupplierProduct } from '../types';
import { ProductDialog, type ProductFormProps } from './ProductDialog';

export function SupplierProductForm(props: ProductFormProps<SupplierProduct>) {
  return <ProductDialog {...props} description={props.product?.description ?? ''}
    buildPayload={({ code, name, description, status }) => ({
      code, name, description: description.trim(), ...(props.product && { status }),
    })} />;
}
