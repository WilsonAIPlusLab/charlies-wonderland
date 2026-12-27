# makes kokoro run on DirectML: depthwise ConvTranspose (not supported there) -> zeros between the samples + ordinary Conv
import sys; sys.path.insert(0, sys.argv[1]); import onnx, numpy as np
from onnx import helper as H, numpy_helper as N
m = onnx.load(sys.argv[2]); g = m.graph; init = {i.name: i for i in g.initializer}; out = []; n = 0
for d in g.node:
    if d.op_type != 'ConvTranspose': out.append(d); continue
    a = {x.name: H.get_attribute_value(x) for x in d.attribute}; w = init.get(d.input[1]); print(d.name, a, w and list(w.dims))
    if a.get('group', 1) == 1 or w is None: out.append(d); continue
    W = N.to_array(w); s = a['strides'][0]; k = W.shape[-1]; p = a.get('pads', [0, 0]); op = a.get('output_padding', [0])[0]; q = d.name.replace('/', '_')
    assert W.ndim == 3 and W.shape[1] == 1
    g.initializer.extend([N.from_array(W[:, :, ::-1].copy(), q + 'w'), N.from_array(np.array([-1], np.int64), q + 'ax'), N.from_array(np.array([0, 0, 0, 0, 0, 0, 0, s - 1], np.int64), q + 'pd'), N.from_array(np.array([0, 0, -1], np.int64), q + 'sh'), N.from_array(np.array(0, W.dtype), q + 'z')])
    out += [H.make_node('Unsqueeze', [d.input[0], q + 'ax'], [q + '1']), H.make_node('Pad', [q + '1', q + 'pd', q + 'z'], [q + '2']), H.make_node('Reshape', [q + '2', q + 'sh'], [q + '3']),
            H.make_node('Conv', [q + '3', q + 'w'] + list(d.input[2:]), d.output, name=d.name + '_c', group=a['group'], kernel_shape=[k], strides=[1], pads=[k - 1 - p[0], k - 1 - p[1] + op - (s - 1)])]; n += 1
del g.node[:]; g.node.extend(out); onnx.save(m, sys.argv[3]); print('changed', n, 'opset', [(o.domain, o.version) for o in m.opset_import])
